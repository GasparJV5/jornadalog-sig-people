# Observabilidade — SIG-Log People (Squad 05)

## 1. Os Três Pilares Implementados

### 1.1. Logs Estruturados (JSON)
Todas as requisições HTTP e eventos publicados emitem JSON padronizado via `log_json()` (`src/infrastructure/publishers.py` e `src/infrastructure/observability.py`):
```json
{
  "timestamp": "2026-12-03T23:00:00+00:00",
  "service": "siglog-people",
  "event": "MotoristaEscalado",
  "level": "INFO",
  "event_id": "..."
}
```

### 1.2. Métricas (Prometheus -> Grafana)
O endpoint `GET /metrics` expõe métricas técnicas e de negócio coletadas pelo Prometheus (`monitoring/prometheus/prometheus.yml`):
* **Métricas HTTP comuns:** `requests_total`, `request_duration_seconds`, `errors_total`, `active_requests`.
* **Métricas de domínio People:** `siglog_people_motoristas_ativos`, `siglog_people_jornadas_ativas`, `siglog_people_conflitos_total`, `siglog_people_certificacoes_total`, `siglog_people_mensagens_processadas_total`.
* **Dashboard Grafana:** Provisionado automaticamente via `monitoring/grafana/provisioning/dashboards/dashboards.yml` + `monitoring/grafana/dashboards/siglog-people.json`.

### 1.3. Tracing Distribuído (OpenTelemetry -> Jaeger)
Cada requisição recebe um `X-Trace-Id` e envia spans OTLP/HTTP (`POST /v1/traces`) para o `otel-collector` (`http://otel-collector:4318`), que exporta para o **Jaeger** (`http://localhost:16686`).
