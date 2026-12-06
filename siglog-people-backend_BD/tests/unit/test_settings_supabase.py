"""Testes unitários de configuração do PostgreSQL / Supabase (DATABASE_URL e SSL)."""
import os
import unittest
from unittest.mock import patch

from src.config.settings import Settings, normalize_pg_url


class SettingsSupabaseTest(unittest.TestCase):
    def test_normaliza_url_supabase_e_aplica_sslmode_require(self):
        url = "postgresql+psycopg://postgres.abc:senha@aws-0-sa-east-1.pooler.supabase.com:5432/postgres"
        norm = normalize_pg_url(url)
        self.assertTrue(norm.startswith("postgresql://postgres.abc:"))
        self.assertIn("sslmode=require", norm)

    def test_nao_sobrescreve_sslmode_explicito(self):
        url = "postgresql://user:pass@aws-0-sa-east-1.pooler.supabase.com:5432/postgres"
        norm = normalize_pg_url(url, sslmode="disable")
        self.assertTrue(norm.endswith("sslmode=disable"))

    def test_postgres_kwargs_prioriza_database_url(self):
        with patch.dict(os.environ, {
            "DATABASE_URL": "postgresql+psycopg://postgres.ref:123@db.supabase.co:5432/postgres"
        }, clear=False):
            kw = Settings(persistence="postgres").postgres_kwargs()
            self.assertIn("conninfo", kw)
            self.assertIn("sslmode=require", kw["conninfo"])

    def test_postgres_kwargs_local_sem_database_url(self):
        env = {"DATABASE_URL": "", "POSTGRES_HOST": "postgres", "POSTGRES_PASSWORD": "abc"}
        with patch.dict(os.environ, env, clear=False):
            kw = Settings(persistence="postgres").postgres_kwargs()
            self.assertEqual(kw["host"], "postgres")
            self.assertEqual(kw["password"], "abc")
