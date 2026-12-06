FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    APP_ENV=production \
    STATIC_FOLDER=/app/static

WORKDIR /app

# Dependências de sistema mínimas para healthcheck
RUN apt-get update && apt-get install -y --no-install-recommends curl \
    && rm -rf /var/lib/apt/lists/* \
    && useradd --create-home --shell /bin/bash appuser

COPY siglog-people-backend_BD/requirements.txt ./requirements.txt
RUN pip install --no-cache-dir -r requirements.txt

# Código-fonte do backend oficial (DDD + PostgreSQL + Outbox) e frontend estático
COPY siglog-people-backend_BD/ ./
COPY static/ ./static/

RUN chown -R appuser:appuser /app
USER appuser

EXPOSE 5005

HEALTHCHECK --interval=10s --timeout=3s --start-period=10s --retries=3 \
    CMD curl -fsS http://localhost:5005/health || exit 1

CMD ["python", "-m", "src.api.app"]
