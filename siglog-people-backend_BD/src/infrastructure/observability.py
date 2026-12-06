"""Instrumentação de Observabilidade: Métricas Prometheus e Tracing OTLP/Jaeger."""
import json
import logging
import os
import secrets
import threading
import time
import urllib.request
from typing import Optional

from flask import g, request

from src.infrastructure.publishers import log_json

try:
    from prometheus_client import (
        CONTENT_TYPE_LATEST,
        CollectorRegistry,
        Counter,
        Gauge,
        Histogram,
        generate_latest,
    )
    _HAS_PROM = True
except ImportError:  # pragma: no cover
    _HAS_PROM = False


class Observability:
    """Coleta métricas HTTP/domínio para Prometheus e envia spans OTLP para o Jaeger."""

    def __init__(self, service_name: str = "siglog-people", otlp_endpoint: Optional[str] = None):
        self.service_name = service_name
        self.otlp_endpoint = (otlp_endpoint or os.getenv("OTEL_EXPORTER_OTLP_ENDPOINT", "")).rstrip("/")
        if _HAS_PROM:
            self.registry = CollectorRegistry()
            self.requests_total = Counter(
                "requests_total", "Total de requisições HTTP recebidas",
                ["method", "endpoint", "status"], registry=self.registry,
            )
            self.request_duration = Histogram(
                "request_duration_seconds", "Duração das requisições HTTP em segundos",
                ["method", "endpoint"], registry=self.registry,
            )
            self.errors_total = Counter(
                "errors_total", "Total de respostas HTTP com erro (4xx/5xx)",
                ["method", "endpoint", "status"], registry=self.registry,
            )
            self.active_requests = Gauge(
                "active_requests", "Requisições HTTP em andamento", registry=self.registry,
            )
            # Métricas de domínio (Seção 19 do Project Kit)
            self.motoristas_ativos = Gauge(
                "siglog_people_motoristas_ativos", "Quantidade de motoristas ativos", registry=self.registry,
            )
            self.jornadas_total = Gauge(
                "siglog_people_jornadas_ativas", "Quantidade de jornadas registradas", registry=self.registry,
            )
            self.conflitos_total = Counter(
                "siglog_people_conflitos_total", "Total de conflitos de jornada detectados", registry=self.registry,
            )
            self.certificacoes_total = Gauge(
                "siglog_people_certificacoes_total", "Total de certificações registradas", registry=self.registry,
            )
            self.mensagens_processadas = Counter(
                "siglog_people_mensagens_processadas_total", "Eventos publicados pelo módulo",
                ["event"], registry=self.registry,
            )
        else:  # pragma: no cover
            self.registry = None

    def atualizar_metricas_dominio(self, container) -> None:
        """Atualiza gauges de domínio a partir dos repositórios ativos."""
        if not _HAS_PROM or container is None:
            return
        try:
            funcionarios = container.repos.funcionarios.list()
            ativos = [f for f in funcionarios if getattr(f, "ativo", True)]
            certs = sum(len(getattr(f, "certificacoes", []) or []) for f in funcionarios)
            self.motoristas_ativos.set(len(ativos))
            self.certificacoes_total.set(certs)
            if hasattr(container.repos, "jornadas"):
                self.jornadas_total.set(len(container.repos.jornadas.list()))
        except Exception:
            pass

    def render_metrics(self):
        if not _HAS_PROM:  # pragma: no cover
            return "# prometheus_client nao instalado\n", "text/plain; charset=utf-8"
        return generate_latest(self.registry), CONTENT_TYPE_LATEST

    def registrar_evento(self, nome_evento: str) -> None:
        if _HAS_PROM:
            self.mensagens_processadas.labels(event=nome_evento).inc()
            if nome_evento == "ConflitoDeJornadaDetectado":
                self.conflitos_total.inc()

    def enviar_span_otlp(self, trace_id: str, span_id: str, nome: str,
                         inicio_ns: int, fim_ns: int, status_code: int) -> None:
        """Envia span OTLP/HTTP JSON ao otel-collector de forma não-bloqueante."""
        if not self.otlp_endpoint:
            return
        payload = {
            "resourceSpans": [{
                "resource": {
                    "attributes": [
                        {"key": "service.name", "value": {"stringValue": self.service_name}},
                    ]
                },
                "scopeSpans": [{
                    "scope": {"name": "siglog-people-http"},
                    "spans": [{
                        "traceId": trace_id,
                        "spanId": span_id,
                        "name": nome,
                        "kind": 2,
                        "startTimeUnixNano": str(inicio_ns),
                        "endTimeUnixNano": str(fim_ns),
                        "attributes": [
                            {"key": "http.status_code", "value": {"intValue": str(status_code)}},
                        ],
                    }],
                }],
            }]
        }
        url = f"{self.otlp_endpoint}/v1/traces"

        def _post():
            try:
                req = urllib.request.Request(
                    url,
                    data=json.dumps(payload).encode("utf-8"),
                    headers={"Content-Type": "application/json"},
                    method="POST",
                )
                urllib.request.urlopen(req, timeout=1.5).read()
            except Exception:
                pass

        threading.Thread(target=_post, daemon=True).start()


def instrumentar_app(app, container) -> Observability:
    obs = Observability(service_name=container.settings.service_name)
    app.config["observability"] = obs

    @app.before_request
    def _obs_inicio():
        g._obs_start = time.perf_counter()
        g._obs_start_ns = time.time_ns()
        g._obs_trace_id = secrets.token_hex(16)
        g._obs_span_id = secrets.token_hex(8)
        if _HAS_PROM and request.path != "/metrics":
            obs.active_requests.inc()

    @app.after_request
    def _obs_fim(response):
        if request.path == "/metrics":
            return response
        duracao = max(0.0, time.perf_counter() - getattr(g, "_obs_start", time.perf_counter()))
        endpoint = request.url_rule.rule if request.url_rule else request.path
        status = str(response.status_code)
        if _HAS_PROM:
            obs.active_requests.dec()
            obs.requests_total.labels(method=request.method, endpoint=endpoint, status=status).inc()
            obs.request_duration.labels(method=request.method, endpoint=endpoint).observe(duracao)
            if response.status_code >= 400:
                obs.errors_total.labels(method=request.method, endpoint=endpoint, status=status).inc()
            if response.status_code == 422 and endpoint == "/allocations":
                obs.conflitos_total.inc()

        trace_id = getattr(g, "_obs_trace_id", None)
        if trace_id:
            response.headers["X-Trace-Id"] = trace_id
            obs.enviar_span_otlp(
                trace_id=trace_id,
                span_id=getattr(g, "_obs_span_id", secrets.token_hex(8)),
                nome=f"{request.method} {endpoint}",
                inicio_ns=getattr(g, "_obs_start_ns", time.time_ns()),
                fim_ns=time.time_ns(),
                status_code=response.status_code,
            )
        if request.path not in ("/", "/static") and not request.path.startswith(("/css/", "/js/", "/static/")):
            log_json(logging.INFO, "http_request", method=request.method, path=endpoint,
                     status=response.status_code, duration_ms=round(duracao * 1000, 2),
                     trace_id=trace_id)
        return response

    @app.get("/metrics", endpoint="metrics")
    def metrics():
        obs.atualizar_metricas_dominio(container)
        body, content_type = obs.render_metrics()
        return body, 200, {"Content-Type": content_type}

    return obs
