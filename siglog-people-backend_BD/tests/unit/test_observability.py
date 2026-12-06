"""Testes unitários de observabilidade, cabeçalhos de segurança e servimento estático."""
import unittest

from src.api.app import create_app
from tests.factories import CPF_OK, novo_container


class ObservabilidadeEStaticTest(unittest.TestCase):
    def setUp(self):
        self.client = create_app(novo_container()).test_client()

    def test_metrics_expoe_metricas_http_e_dominio(self):
        self.client.get("/health")
        self.client.post("/drivers", json={"nome": "Ana", "cpf": CPF_OK, "cnh_categoria": "C"})
        resp = self.client.get("/metrics")
        self.assertEqual(resp.status_code, 200)
        body = resp.get_data(as_text=True)
        self.assertIn("requests_total", body)
        self.assertIn("request_duration_seconds", body)
        self.assertIn("siglog_people_motoristas_ativos 1.0", body)

    def test_headers_cors_seguranca_e_trace(self):
        resp = self.client.get("/health")
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(resp.headers.get("Access-Control-Allow-Origin"), "*")
        self.assertEqual(resp.headers.get("X-Content-Type-Options"), "nosniff")
        self.assertTrue(resp.headers.get("X-Trace-Id"))

    def test_serve_index_html_na_raiz(self):
        resp = self.client.get("/")
        self.assertEqual(resp.status_code, 200)
        self.assertIn("SIG-Log People", resp.get_data(as_text=True))
