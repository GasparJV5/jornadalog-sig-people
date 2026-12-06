# Contrato da API REST — SIG-Log People

A especificação completa e oficial da API está versionada em [`siglog-people-backend_BD/openapi.yaml`](../siglog-people-backend_BD/openapi.yaml) (OpenAPI 3.0.3), validada automaticamente em CI pelo teste de contrato [`test_openapi.py`](../siglog-people-backend_BD/tests/contract/test_openapi.py).

## 1. Padrão de Erros da API
Todas as falhas retornam JSON no envelope padronizado:
```json
{
  "error": {
    "code": "REGRA_DE_NEGOCIO",
    "message": "Alocação não permitida.",
    "violacoes": [
      {
        "codigo": "DESCANSO_INSUFICIENTE",
        "mensagem": "Descanso de 8.0h; mínimo 11h."
      }
    ]
  }
}
```

| HTTP Status | Código (`error.code`) | Significado |
| :--- | :--- | :--- |
| `400` | `VALIDATION_ERROR` | Campo obrigatório ausente, formato de data/hora inválido ou CPF inválido. |
| `404` | `NOT_FOUND` | Motorista, veículo, escala ou jornada não encontrada. |
| `409` | `CONFLICT` | CPF, placa ou nome de turno duplicado; motorista já alocado na escala. |
| `422` | `REGRA_DE_NEGOCIO` / `DOMAIN_ERROR` | Violação das regras de alocação (descanso, CNH, certificação, disponibilidade, conflito). |

## 2. Principais Endpoints (Porta `5005`)
* `GET /health` e `GET /metrics` (saúde e telemetria Prometheus)
* `GET / POST /drivers`, `GET /drivers/{id}`
* `POST /drivers/{id}/certifications`
* `GET / POST /drivers/{id}/availability`
* `POST /vehicles`
* `POST /shifts`
* `POST /schedules`, `GET /schedules/{id}`, `GET /schedules/{id}/conflicts`
* `POST /allocations/validate`, `POST /allocations`
* `POST /journeys/start`, `POST /journeys/{id}/finish`, `POST /journeys/validate`
* `POST /rest-periods/validate`, `POST /rest-periods`
