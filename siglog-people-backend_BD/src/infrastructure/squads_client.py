"""Clientes HTTP resilientes para conexão com as APIs dos outros Squads do SIG-Log.

Squads já entregues no repositório marcolinoee/ads_universo_siglog:
- Squad 01 (siglog-wms):      GET /health (porta padrão 8001)
- Squad 03 (siglog-track):    GET /health, GET /alerts, GET /incidents (porta padrão 8003, X-API-Key)
- Squad 06 (siglog-customer): GET /health, GET /orders (porta padrão 8006, X-API-Key)
"""
import json
import urllib.error
import urllib.request
from typing import Any, Dict, List, Optional, Tuple


def _get_json(url: str, headers: Optional[Dict[str, str]] = None,
              timeout: float = 2.0) -> Tuple[bool, Optional[int], Any, Optional[str]]:
    req = urllib.request.Request(url, headers=headers or {}, method="GET")
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            raw = resp.read().decode("utf-8", errors="replace")
            data = json.loads(raw) if raw else {}
            return True, resp.status, data, None
    except urllib.error.HTTPError as exc:
        return False, exc.code, None, f"HTTP {exc.code}"
    except Exception as exc:
        return False, None, None, str(exc)[:120]


class SquadsIntegrationClient:
    """Agrega status e dados reais de siglog-track, siglog-wms e siglog-customer sem derrubar a API."""

    def __init__(self, settings, http_get=_get_json):
        self.cfg = settings
        self._get = http_get

    def _probe(self, nome: str, base_url: str, path: str = "/health",
               headers: Optional[Dict[str, str]] = None) -> dict:
        url = (base_url or "").strip().rstrip("/")
        if not url:
            return {"squad": nome, "url": None, "status": "nao_configurado", "detalhe": "URL não configurada"}
        ok, code, data, err = self._get(f"{url}{path}", headers=headers)
        if ok:
            return {"squad": nome, "url": url, "status": "online", "http_status": code, "detalhe": data}
        return {"squad": nome, "url": url, "status": "offline", "http_status": code, "detalhe": err}

    def status_geral(self) -> dict:
        track_headers = {"X-API-Key": self.cfg.track_api_key} if self.cfg.track_api_key else {}
        cust_headers = {"X-API-Key": self.cfg.customer_api_key} if self.cfg.customer_api_key else {}
        wms_headers = {"X-API-Key": self.cfg.wms_api_key} if self.cfg.wms_api_key else {}

        squads = [
            self._probe("siglog-wms", self.cfg.wms_base_url, "/health", wms_headers),
            self._probe("siglog-track", self.cfg.track_base_url, "/health", track_headers),
            self._probe("siglog-customer", self.cfg.customer_base_url, "/health", cust_headers),
        ]
        online = sum(1 for s in squads if s["status"] == "online")
        return {
            "rabbitmq": "memory" if self.cfg.rabbitmq_url.startswith("memory://") else "configurado",
            "consumidor_ativo": self.cfg.consumir_eventos,
            "squads_online": online,
            "squads_total": len(squads),
            "squads": squads,
        }

    def feed_operacional(self, eventos_recebidos: Optional[List[dict]] = None) -> dict:
        """Busca incidentes/alertas do Track e pedidos do Customer (degradando graciosamente se offline)."""
        sinistros: List[dict] = []
        alertas: List[dict] = []
        pedidos: List[dict] = []
        fontes: Dict[str, str] = {}

        track_url = (self.cfg.track_base_url or "").strip().rstrip("/")
        if track_url:
            hdrs = {"X-API-Key": self.cfg.track_api_key} if self.cfg.track_api_key else {}
            ok_inc, _, data_inc, _ = self._get(f"{track_url}/incidents", headers=hdrs)
            ok_al, _, data_al, _ = self._get(f"{track_url}/alerts", headers=hdrs)
            if ok_inc and isinstance(data_inc, list):
                sinistros = data_inc[:20]
            if ok_al and isinstance(data_al, list):
                alertas = data_al[:20]
            fontes["siglog-track"] = "online" if (ok_inc or ok_al) else "offline"
        else:
            fontes["siglog-track"] = "nao_configurado"

        cust_url = (self.cfg.customer_base_url or "").strip().rstrip("/")
        if cust_url and self.cfg.customer_api_key:
            ok_ord, _, data_ord, _ = self._get(
                f"{cust_url}/orders?limit=10", headers={"X-API-Key": self.cfg.customer_api_key}
            )
            if ok_ord and isinstance(data_ord, list):
                pedidos = data_ord[:10]
            fontes["siglog-customer"] = "online" if ok_ord else "offline"
        elif cust_url:
            fontes["siglog-customer"] = "sem_api_key"
        else:
            fontes["siglog-customer"] = "nao_configurado"

        return {
            "fontes": fontes,
            "sinistros_track": sinistros,
            "alertas_track": alertas,
            "pedidos_customer": pedidos,
            "eventos_rabbitmq": list(eventos_recebidos or []),
        }
