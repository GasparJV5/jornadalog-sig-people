# Arquitetura do Microsserviço — SIG-Log People

## 1. Arquitetura em Camadas (DDD + Clean Architecture)

```
┌──────────────────────────────────────────────────────────┐
│                     CAMADA DE UI                         │
│         SPA Estática Corporativa (static/)               │
├──────────────────────────────────────────────────────────┤
│                     API LAYER                            │
│    Flask Controllers / Parsing / Serializers / CORS      │
├──────────────────────────────────────────────────────────┤
│                  APPLICATION LAYER                       │
│         Use Cases (UC01–UC10) / Ports / DTOs             │
├──────────────────────────────────────────────────────────┤
│                    DOMAIN LAYER                          │
│      Entities / Value Objects / Rules / Events / Errors  │
├──────────────────────────────────────────────────────────┤
│                 INFRASTRUCTURE LAYER                     │
│  PostgreSQL 18 (psycopg3) / Memory / Outbox Relay / RMQ  │
├──────────────────────────────────────────────────────────┤
│                   OBSERVABILITY                          │
│     Structured JSON Logs / Prometheus /metrics / OTLP    │
└──────────────────────────────────────────────────────────┘
```

## 2. Padrão Transactional Outbox e Persistência
* **Transação por requisição:** No modo `PERSISTENCE=postgres`, cada requisição HTTP executa em uma única transação (`db.commit()` em status `< 400`, `db.rollback()` em erro).
* **Exceção de Auditoria (HTTP 422):** Quando uma alocação é negada por conflito de jornada (`AlocacaoNegada`), o backend realiza rollback implícito de escritas de alocação, mas persiste o evento `ConflitoDeJornadaDetectado` em `outbox_eventos` com `g.persistir_mesmo_com_erro = True`.
* **Relay Assíncrono:** O worker `src/infrastructure/outbox_relay.py` lê registros `PENDENTE` com `FOR UPDATE SKIP LOCKED`, publica na exchange topic `siglog.events` do RabbitMQ e atualiza para `PROCESSADO` (ou `ERRO` após `OUTBOX_MAX_TENTATIVAS`).

## 3. Estratégia de Containerização
O `docker-compose.yml` orquestra:
1. `postgres` (PostgreSQL 18 isolado do serviço)
2. `db-init` (aplica migrations `000`–`003` e seeds idempotentes)
3. `siglog-people-api` (API Flask + frontend estático na porta `5005`)
4. `outbox-relay` (publicador contínuo no RabbitMQ)
5. `rabbitmq`, `postgres-exporter`, `prometheus`, `grafana`, `otel-collector` e `jaeger`.
