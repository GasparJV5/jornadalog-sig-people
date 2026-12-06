"""Conexão compartilhada pelos scripts de banco (suporta PostgreSQL local e Supabase via DATABASE_URL)."""
import os
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[2]

try:
    from dotenv import load_dotenv
    for pasta in (RAIZ, RAIZ.parent):
        if (pasta / ".env").is_file():
            load_dotenv(pasta / ".env", override=False)
            break
except ImportError:  # python-dotenv é opcional
    pass


def conectar():
    import psycopg
    db_url = os.getenv("DATABASE_URL", "").strip()
    if db_url:
        u = db_url.replace("postgresql+psycopg://", "postgresql://", 1)
        if u.startswith("postgres://"):
            u = "postgresql://" + u[len("postgres://"):]
        sslmode = os.getenv("POSTGRES_SSLMODE", "").strip()
        if not sslmode and ("supabase.com" in u or "supabase.co" in u) and "sslmode=" not in u:
            sslmode = "require"
        if sslmode and "sslmode=" not in u:
            sep = "&" if "?" in u else "?"
            u = f"{u}{sep}sslmode={sslmode}"
        return psycopg.connect(conninfo=u)

    senha = os.getenv("POSTGRES_PASSWORD")
    if not senha:
        raise SystemExit("Configure DATABASE_URL ou POSTGRES_PASSWORD.")
    host = os.getenv("POSTGRES_HOST", "localhost")
    kwargs = {
        "host": host,
        "port": os.getenv("POSTGRES_PORT", "5432"),
        "dbname": os.getenv("POSTGRES_DB", "RH_Jornada"),
        "user": os.getenv("POSTGRES_USER", "rh_admin"),
        "password": senha,
    }
    sslmode = os.getenv("POSTGRES_SSLMODE", "").strip()
    if not sslmode and ("supabase.com" in host or "supabase.co" in host):
        sslmode = "require"
    if sslmode:
        kwargs["sslmode"] = sslmode
    return psycopg.connect(**kwargs)
