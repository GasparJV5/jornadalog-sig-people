"""Anti-Corruption Layer (ACL) entre o SIG-Log People e a plataforma SIG-Log.

Padrao corporativo oficial (corporate/event_catalog.md):
- Exchange topic: `siglog.events`
- Routing key: `people.<evento_snake_case>` (ex.: `people.motorista_escalado`)
- Envelope obrigatorio de 6 chaves:
  `eventType`, `version`, `eventId`, `occurredAt`, `producer`, `payload`
"""
from datetime import datetime, timezone
from typing import Dict, List, Optional, Tuple
import uuid

CHAVES_ENVELOPE = ("eventType", "version", "eventId", "occurredAt", "producer", "payload")
PRODUCER_PEOPLE = "siglog-people"

ROUTING_KEYS_SAIDA: Dict[str, str] = {
    "MotoristaEscalado": "people.motorista_escalado",
    "JornadaIniciada": "people.jornada_iniciada",
    "JornadaFinalizada": "people.jornada_finalizada",
    "DescansoRegistrado": "people.descanso_registrado",
    "CertificacaoAtualizada": "people.certificacao_atualizada",
    "ConflitoDeJornadaDetectado": "people.conflito_de_jornada_detectado",
}

EVENTOS_INTERESSE_ENTRADA: Dict[str, str] = {
    "fleet.rota_otimizada": "RotaOtimizada",
    "fleet.viagem_iniciada": "ViagemIniciada",
    "track.sinistro_registrado": "SinistroRegistrado",
    "track.sensor_temperatura_alerta": "SensorTemperaturaAlerta",
    "customer.entrega_avaliada": "EntregaAvaliada",
    "wms.carga_expedida": "CargaExpedida",
}


class EventoCorporativoInvalido(ValueError):
    """Envelope ou payload fora do contrato minimo corporativo."""


def routing_key_corporativa(event_name: str) -> str:
    if event_name in ROUTING_KEYS_SAIDA:
        return ROUTING_KEYS_SAIDA[event_name]
    snake = "".join(f"_{c.lower()}" if c.isupper() else c for c in event_name).lstrip("_")
    return f"people.{snake}"


def _traduzir_payload_saida(event_name: str, payload: dict) -> dict:
    """Garante os campos esperados no catalogo corporativo e pelo siglog-track."""
    p = dict(payload or {})
    if event_name == "MotoristaEscalado":
        viagem = p.get("viagemId") or p.get("viagem_id") or f"VGM-ESC-{p.get('escala_id', '0')}"
        return {
            "alocacaoId": str(p.get("alocacaoId") or p.get("alocacao_id") or ""),
            "escalaId": str(p.get("escalaId") or p.get("escala_id") or ""),
            "motoristaId": str(p.get("motoristaId") or p.get("motorista_id") or ""),
            "veiculoId": str(p.get("veiculoId") or p.get("veiculo_id") or ""),
            "viagemId": str(viagem),
            "inicioJornadaAt": p.get("inicioJornadaAt") or p.get("inicio"),
            "fimPrevistoAt": p.get("fimPrevistoAt") or p.get("fim"),
            "cnhCategoria": p.get("cnhCategoria") or p.get("cnh_categoria") or "C",
        }
    return p


def para_envelope_corporativo(event_name: str, envelope_ou_payload: dict) -> dict:
    """Converte o envelope interno/outbox para o envelope corporativo oficial de 6 chaves."""
    if all(k in envelope_ou_payload for k in CHAVES_ENVELOPE):
        return envelope_ou_payload

    event_id = str(envelope_ou_payload.get("event_id") or uuid.uuid4())
    occurred = envelope_ou_payload.get("occurred_at") or datetime.now(timezone.utc).isoformat().replace("+00:00", "Z")
    inner = envelope_ou_payload.get("payload") if "payload" in envelope_ou_payload else envelope_ou_payload
    nome = envelope_ou_payload.get("event") or event_name
    return {
        "eventType": nome,
        "version": "1.0",
        "eventId": event_id,
        "occurredAt": occurred,
        "producer": PRODUCER_PEOPLE,
        "payload": _traduzir_payload_saida(nome, inner),
    }


def ler_envelope_corporativo(msg: dict) -> dict:
    """Valida as 6 chaves obrigatorias de eventos recebidos de outros squads."""
    if not isinstance(msg, dict):
        raise EventoCorporativoInvalido("mensagem deve ser um objeto JSON")
    faltando = [k for k in CHAVES_ENVELOPE if k not in msg]
    if faltando:
        raise EventoCorporativoInvalido(f"envelope sem a(s) chave(s): {', '.join(faltando)}")
    if not isinstance(msg["payload"], dict):
        raise EventoCorporativoInvalido("campo 'payload' deve ser um objeto JSON")
    return msg


class RepositorioEventosRecebidos:
    """Armazena eventos externos consumidos via RabbitMQ com deduplicacao por eventId."""

    def __init__(self, limite: int = 200):
        self._limite = limite
        self._processados: set[str] = set()
        self._historico: List[dict] = []

    def processar(self, msg: dict) -> Tuple[bool, Optional[dict]]:
        env = ler_envelope_corporativo(msg)
        eid = env["eventId"]
        if eid in self._processados:
            return False, None
        self._processados.add(eid)
        registro = {
            "eventId": eid,
            "eventType": env["eventType"],
            "producer": env["producer"],
            "occurredAt": env["occurredAt"],
            "payload": env["payload"],
        }
        self._historico.insert(0, registro)
        if len(self._historico) > self._limite:
            self._historico.pop()
        return True, registro

    def listar(self) -> List[dict]:
        return list(self._historico)
