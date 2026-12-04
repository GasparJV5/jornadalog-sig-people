# Plano e Cenários de Teste de Carga — SIG-Log People

## 1. Ferramenta e Script
Os cenários de carga são definidos com **K6** no arquivo [`tests/load/k6_load_test.js`](../tests/load/k6_load_test.js), direcionados aos endpoints críticos `/health` e `/drivers` na porta `5005`.

## 2. Cenários Definidos (Seção 11 do Project Kit)

| Cenário | Taxa Alvo | Duração | VUs Máx. | Critério de Aceite (Thresholds) |
| :--- | :--- | :--- | :--- | :--- |
| **Normal** | `100 req/s` | `30s` | `100` | `http_req_failed < 1%` |
| **Pico** | `500 req/s` | `30s` | `250` | `p(95) < 300ms` |
| **Extremo** | `1000 req/s` | `20s` | `500` | `p(99) < 600ms` |

## 3. Como Executar
Com o ambiente Docker em execução (`docker compose up -d`):
```bash
k6 run tests/load/k6_load_test.js
```
Ou apontando para outra URL:
```bash
k6 run -e BASE_URL=http://localhost:5005 tests/load/k6_load_test.js
```

## 4. Métricas Monitoradas Durante o Teste
Acompanhar em tempo real no **Grafana** (`http://localhost:3000`) e **Prometheus** (`http://localhost:9090`):
* `requests_total` (Requests/min)
* `request_duration_seconds` (Latência p95 e p99)
* `errors_total` (Taxa de erros)
* `active_requests` (Concorrência ativa)
