"""Testes unitários e de integração da ACL corporativa, consumidor RabbitMQ e clientes dos Squads."""
import json
import unittest

from src.api.app import create_app
from src.config.settings import Settings
from src.infrastructure.acl_corporativa import (
    CHAVES_ENVELOPE,
    EventoCorporativoInvalido,
    RepositorioEventosRecebidos,
    para_envelope_corporativo,
    routing_key_corporativa,
)
from src.infrastructure.consumidor import declarar_topologia, tratar_mensagem
from src.infrastructure.squads_client import SquadsIntegrationClient
from tests.factories import novo_container


class AclCorporativaTest(unittest.TestCase):
    def test_traduz_motorista_escalado_para_envelope_corporativo_6_chaves(self):
        interno = {
            "event_id": "evt-1",
            "event": "MotoristaEscalado",
            "occurred_at": "2026-03-02T06:00:00+00:00",
            "payload": {
                "alocacao_id": "10",
                "motorista_id": "2",
                "veiculo_id": "5",
                "inicio": "2026-03-02T06:00:00",
                "fim": "2026-03-02T14:00:00",
                "escala_id": "3",
                "viagem_id": "VGM-10",
            },
        }
        corp = para_envelope_corporativo("MotoristaEscalado", interno)
        self.assertEqual(set(CHAVES_ENVELOPE), set(corp.keys()))
        self.assertEqual(corp["eventType"], "MotoristaEscalado")
        self.assertEqual(corp["producer"], "siglog-people")
        self.assertEqual(corp["payload"]["motoristaId"], "2")
        self.assertEqual(corp["payload"]["viagemId"], "VGM-10")
        self.assertEqual(corp["payload"]["escalaId"], "3")
        self.assertEqual(routing_key_corporativa("MotoristaEscalado"), "people.motorista_escalado")

    def test_repositorio_eventos_recebidos_deduplica_por_event_id(self):
        repo = RepositorioEventosRecebidos()
        msg = {
            "eventType": "SinistroRegistrado",
            "version": "1.0",
            "eventId": "sin-1",
            "occurredAt": "2026-10-15T18:45:12Z",
            "producer": "siglog-track",
            "payload": {"sinistroId": "SIN-1", "cargaId": "CRG-1", "tipoSinistro": "AVARIA"},
        }
        ok1, reg1 = repo.processar(msg)
        ok2, reg2 = repo.processar(msg)
        self.assertTrue(ok1)
        self.assertIsNotNone(reg1)
        self.assertFalse(ok2)
        self.assertIsNone(reg2)
        self.assertEqual(len(repo.listar()), 1)

    def test_rejeita_envelope_sem_chaves_obrigatorias(self):
        repo = RepositorioEventosRecebidos()
        with self.assertRaises(EventoCorporativoInvalido):
            repo.processar({"event": "Invalido"})


class ConsumidorRabbitMQTest(unittest.TestCase):
    def test_tratar_mensagem_valida_e_invalida_para_dlq(self):
        repo = RepositorioEventosRecebidos()
        ok_msg = json.dumps({
            "eventType": "EntregaAvaliada",
            "version": "1.0",
            "eventId": "ent-1",
            "occurredAt": "2026-11-27T12:00:00Z",
            "producer": "siglog-customer",
            "payload": {"avaliacaoId": "A1", "nota": 5},
        }).encode("utf-8")
        self.assertTrue(tratar_mensagem(ok_msg, lambda m: repo.processar(m)[0]))
        self.assertFalse(tratar_mensagem(b"nao-e-json", lambda m: True))

    def test_declarar_topologia_configura_fila_e_dlq(self):
        class _Canal:
            def __init__(self):
                self.chamadas = []
            def exchange_declare(self, *a, **kw): self.chamadas.append(("ex", a[0]))
            def queue_declare(self, *a, **kw): self.chamadas.append(("q", a[0]))
            def queue_bind(self, *a, **kw): self.chamadas.append(("bind", a[0], kw.get("routing_key")))

        canal = _Canal()
        declarar_topologia(canal)
        self.assertIn(("q", "people.eventos"), canal.chamadas)
        self.assertIn(("q", "people.eventos.dlq"), canal.chamadas)
        self.assertIn(("bind", "people.eventos", "track.sinistro_registrado"), canal.chamadas)


class SquadsIntegrationTest(unittest.TestCase):
    def test_status_e_feed_com_mocks_dos_squads(self):
        def fake_get(url, headers=None, timeout=2.0):
            if url.endswith("/health"):
                return True, 200, {"status": "ok"}, None
            if url.endswith("/incidents"):
                return True, 200, [{"sinistroId": "SIN-1", "cargaId": "CRG-1", "tipoSinistro": "AVARIA"}], None
            if url.endswith("/alerts"):
                return True, 200, [{"alertaId": "AL-1", "tipo": "TEMPERATURA"}], None
            if "/orders" in url:
                return True, 200, [{"id": "PED-1", "status": "EM_TRANSPORTE"}], None
            return False, 404, None, "Not Found"

        cfg = Settings(
            track_base_url="http://track:8003",
            wms_base_url="http://wms:8001",
            customer_base_url="http://customer:8006",
            customer_api_key="sk_test",
        )
        cli = SquadsIntegrationClient(cfg, http_get=fake_get)
        st = cli.status_geral()
        self.assertEqual(st["squads_online"], 3)
        feed = cli.feed_operacional([{"eventType": "ViagemIniciada", "producer": "siglog-fleet"}])
        self.assertEqual(len(feed["sinistros_track"]), 1)
        self.assertEqual(len(feed["alertas_track"]), 1)
        self.assertEqual(len(feed["pedidos_customer"]), 1)
        self.assertEqual(len(feed["eventos_rabbitmq"]), 1)

    def test_rotas_integrations_na_api_flask(self):
        client = create_app(novo_container()).test_client()
        r_st = client.get("/integrations/status")
        self.assertEqual(r_st.status_code, 200)
        self.assertIn("squads", r_st.get_json())
        r_fd = client.get("/integrations/feed")
        self.assertEqual(r_fd.status_code, 200)
        self.assertIn("eventos_rabbitmq", r_fd.get_json())
