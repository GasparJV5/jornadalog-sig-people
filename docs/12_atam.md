# Relatório ATAM (Architecture Tradeoff Analysis Method) — SIG-Log People

## Cenário 1 — Performance (Aumento Repentino de Requisições)
* **Estímulo:** Pico de 500–1000 req/s na consulta de motoristas e validações de escala no início do turno.
* **Decisão Arquitetural:** Índices compostos no PostgreSQL (`idx_alocacoes_funcionario`, `idx_disp_funcionario_dia`, `idx_outbox_pendentes`) + motor de regras em memória na execução do caso de uso sem chamadas síncronas a outros microsserviços (réplica local de veículos).
* **Benefício:** Validação determinística com baixa latência, sem gargalo de rede entre Squads.
* **Custo / Trade-off:** Requer sincronização assíncrona dos dados de veículos via `POST /vehicles` (eventual consistency).

## Cenário 2 — Disponibilidade (Dependência Externa Indisponível)
* **Estímulo:** Queda temporária do broker RabbitMQ durante a confirmação de uma alocação (`POST /allocations`).
* **Decisão Arquitetural:** Padrão **Transactional Outbox** (`outbox_eventos` + `outbox_relay.py` com retentativas e `FOR UPDATE SKIP LOCKED`).
* **Benefício:** A alocação não falha nem perde o evento `MotoristaEscalado`; quando o RabbitMQ volta, o relay entrega os eventos pendentes.
* **Custo / Trade-off:** Entrega *at-least-once* com pequeno atraso (polling padrão de 2s) e necessidade de idempotência no consumidor Fleet usando `event_id`.

## Cenário 3 — Segurança (Tentativa de Acesso ou Manipulação Indevida)
* **Estímulo:** Submissão de payloads inválidos, CPF adulterado ou tentativa de burlar regras de descanso de 11h.
* **Decisão Arquitetural:** Validação em dupla camada (preventiva no frontend e autoritativa no domínio/backend) + constraints `CHECK`/`UNIQUE`/`FK` no PostgreSQL + queries parametrizadas em `psycopg` 3.
* **Benefício:** Invariantes da CLT (Art. 66/67) e integridade referencial garantidas mesmo se a chamada vier fora da UI.
* **Custo / Trade-off:** Maior verbosidade no tratamento e mapeamento de erros (`400`, `409`, `422`).

## Cenário 4 — Escalabilidade (Crescimento de Volume de Transações)
* **Estímulo:** Aumento simultâneo de escalas e múltiplos relays consumindo a fila de eventos.
* **Decisão Arquitetural:** Arquitetura stateless na API Flask + `FOR UPDATE SKIP LOCKED` no worker `outbox_relay.py`.
* **Benefício:** Permite escalar horizontalmente réplicas da API e múltiplos workers de relay sem duplicar processamento simultâneo da mesma linha da outbox.
* **Custo / Trade-off:** Exige pool/gerenciamento de conexões no PostgreSQL em alta concorrência.
