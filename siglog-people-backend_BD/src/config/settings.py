"""Parâmetros de negócio e de infraestrutura (sobrescrevíveis por variáveis de ambiente)."""
import os
from dataclasses import dataclass
from pathlib import Path

try:  # .env opcional (mesmo arquivo usado pelos scripts de migrations/seeds)
    from dotenv import load_dotenv
    for _pasta in Path(__file__).resolve().parents[:4]:
        if (_pasta / ".env").is_file():
            load_dotenv(_pasta / ".env", override=False)
            break
except ImportError:  # pragma: no cover
    pass


def normalize_pg_url(url: str, sslmode: str = "") -> str:
    """Normaliza DATABASE_URL (inclusive formato postgresql+psycopg:// do Supabase) para psycopg 3."""
    u = url.strip().replace("postgresql+psycopg://", "postgresql://", 1)
    if u.startswith("postgres://"):
        u = "postgresql://" + u[len("postgres://"):]
    mode = (sslmode or os.getenv("POSTGRES_SSLMODE", "")).strip()
    if not mode and ("supabase.co" in u or "supabase.com" in u):
        if "sslmode=" not in u:
            mode = "require"
    if mode and "sslmode=" not in u:
        sep = "&" if "?" in u else "?"
        u = f"{u}{sep}sslmode={mode}"
    return u


@dataclass(frozen=True)
class Settings:
    # Regras de jornada (referência: Lei 13.103/2015 - motorista profissional)
    jornada_max_horas: float = float(os.getenv("JORNADA_MAX_HORAS", "10"))
    descanso_minimo_horas: float = float(os.getenv("DESCANSO_MINIMO_HORAS", "11"))
    # Persistência: "memory" (padrão, usado nos testes) ou "postgres"
    persistence: str = os.getenv("PERSISTENCE", "memory")
    rabbitmq_url: str = os.getenv("RABBITMQ_URL", "memory://")
    rabbitmq_exchange: str = os.getenv("RABBITMQ_EXCHANGE", "siglog.events")
    consumir_eventos: bool = os.getenv("CONSUMIR_EVENTOS", "false").lower() == "true"
    service_name: str = "siglog-people"
    # Integração REST com os outros Squads (marcolinoee/ads_universo_siglog)
    track_base_url: str = os.getenv("TRACK_BASE_URL", "")
    track_api_key: str = os.getenv("TRACK_API_KEY", "dev-people")
    wms_base_url: str = os.getenv("WMS_BASE_URL", "")
    wms_api_key: str = os.getenv("WMS_API_KEY", "")
    customer_base_url: str = os.getenv("CUSTOMER_BASE_URL", "")
    customer_api_key: str = os.getenv("CUSTOMER_API_KEY", "")

    def postgres_kwargs(self) -> dict:
        """Aceita DATABASE_URL (ex.: Supabase pooler) ou variáveis POSTGRES_* individuais."""
        db_url = os.getenv("DATABASE_URL", "").strip()
        if db_url:
            return {"conninfo": normalize_pg_url(db_url)}

        senha = os.getenv("POSTGRES_PASSWORD")
        if not senha:
            raise ValueError("Configure DATABASE_URL ou POSTGRES_PASSWORD no ambiente/.env.")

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
        return kwargs
