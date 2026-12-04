# Especificação de Requisitos — SIG-Log People (Squad 05)

## 1. Requisitos Funcionais (Casos de Uso UC01–UC10)

| Código | Caso de Uso | Endpoint Principal | Regras e Comportamento |
| :--- | :--- | :--- | :--- |
| **UC01** | Cadastrar funcionário | `POST /drivers`, `GET /drivers`, `GET /drivers/{id}` | Valida nome, CPF (dígitos verificadores), unicidade de CPF, tipo (`MOTORISTA` ou `OPERADOR`) e categoria de CNH (`A`–`E`) obrigatória para motorista. |
| **UC02** | Registrar certificação | `POST /drivers/{id}/certifications` | Vincula certificações (ex.: `MOPP`, `NR-11`) com data de emissão e validade, publicando `CertificacaoAtualizada`. |
| **UC03** | Registrar disponibilidade | `POST /drivers/{id}/availability`, `GET /drivers/{id}/availability` | Registra janelas disponíveis ou bloqueios de indisponibilidade (`disponivel=false`, que têm precedência na regra). |
| **UC04** | Criar turno | `POST /shifts` | Cadastra turnos com suporte a virada de meia-noite (ex.: `22:00`–`06:00`). |
| **UC05** | Criar escala | `POST /schedules` | Associa uma data operacional a um turno cadastrado. |
| **UC06** | Validar jornada | `POST /journeys/validate`, `POST /journeys/start`, `POST /journeys/{id}/finish` | Garante limite máximo de **10 horas** (`JORNADA_MAX_HORAS`) por jornada. |
| **UC07** | Validar descanso | `POST /rest-periods/validate`, `POST /rest-periods` | Garante intervalo mínimo consecutivo de **11 horas** (`DESCANSO_MINIMO_HORAS`) sem sobreposição com trabalho. |
| **UC08** | Alocar motorista | `POST /allocations`, `POST /allocations/validate` | Executa o Motor de Regras completo e, se válido, persiste alocação e grava `MotoristaEscalado` no Outbox. |
| **UC09** | Detectar conflito | `GET /schedules/{id}/conflicts` | Identifica sobreposições de motorista (`CONFLITO_MOTORISTA`) ou veículo (`CONFLITO_VEICULO`) e emite `ConflitoDeJornadaDetectado` em negação 422. |
| **UC10** | Consultar escala | `GET /schedules/{id}` | Retorna dados da escala, turno associado e lista completa de alocações. |

## 2. Requisitos Não Funcionais (RNFs)
* **RNF01 — Arquitetura Desacoplada:** Separação em camadas DDD (`domain`, `application`, `infrastructure`, `api`, `config`) sem dependência de framework no domínio.
* **RNF02 — Consistência Transacional:** Operação de negócio e gravação na tabela `outbox_eventos` na mesma transação ACID do PostgreSQL 18.
* **RNF03 — Contrato Formal:** 100% das rotas da API aderentes ao `openapi.yaml` e validadas por testes automáticos de contrato.
* **RNF04 — Observabilidade:** Logs JSON estruturados, endpoint `/metrics` compatível com Prometheus e exportação de traces OTLP para Jaeger.
* **RNF05 — Usabilidade (Heurísticas de Nielsen):** Interface responsiva com feedback visual de status da API, prevenção de erros em formulários (máscara/validação de CPF) e mensagens explicativas para bloqueios 422.
