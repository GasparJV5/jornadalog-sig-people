# Catálogo de Eventos de Domínio — SIG-Log People

## 1. Padrão de Envelope e Transporte
* **Broker:** RabbitMQ 4 (`amqp://...`)
* **Exchange:** `siglog.events` (tipo `topic`, durável)
* **Routing Key:** Nome exato do evento (ex.: `MotoristaEscalado`)
* **Garantia:** *At-least-once* via Transactional Outbox (`outbox_eventos` -> `outbox_relay.py`). Consumidores devem deduplicar por `event_id`.

```json
{
  "event_id": "550e8400-e29b-41d4-a716-446655440000",
  "event": "MotoristaEscalado",
  "occurred_at": "2026-03-02T06:00:00+00:00",
  "payload": {
    "alocacao_id": "1",
    "motorista_id": "1",
    "veiculo_id": "1",
    "inicio": "2026-03-02T06:00:00",
    "fim": "2026-03-02T14:00:00",
    "escala_id": "1",
    "viagem_id": "VG-2026-089"
  }
}
```

## 2. Catálogo Oficial (6 Eventos)

| Evento | Produtor / Gatilho | Campos do `payload` | Consumidores |
| :--- | :--- | :--- | :--- |
| **`MotoristaEscalado`** | Alocação aceita (`POST /allocations`) | `alocacao_id`, `motorista_id`, `veiculo_id`, `inicio`, `fim`, `escala_id`, `viagem_id` (nullable) | **Squad Fleet** |
| **`JornadaIniciada`** | Início de jornada (`POST /journeys/start`) | `jornada_id`, `funcionario_id`, `alocacao_id`, `inicio` | Tracking |
| **`JornadaFinalizada`** | Fim de jornada (`POST /journeys/{id}/finish`) | `jornada_id`, `funcionario_id`, `inicio`, `fim`, `horas`, `excedeu_limite` | Tracking, Finance |
| **`DescansoRegistrado`** | Descanso validado e salvo (`POST /rest-periods`) | `descanso_id`, `funcionario_id`, `inicio`, `fim`, `horas` | Compliance |
| **`CertificacaoAtualizada`** | Certificação criada/renovada (`POST /drivers/{id}/certifications`) | `funcionario_id`, `tipo`, `validade` | Auditoria / RH |
| **`ConflitoDeJornadaDetectado`** | Tentativa de alocação bloqueada com conflito (HTTP 422) | `funcionario_id`, `veiculo_id`, `inicio`, `fim`, `conflitos[{codigo, mensagem}]` | Auditoria / Alertas |
