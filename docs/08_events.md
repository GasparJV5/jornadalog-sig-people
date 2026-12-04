# Catálogo de Eventos de Domínio — SIG-Log People

## 1. Padrão Corporativo Oficial (`corporate/event_catalog.md`)
* **Broker:** RabbitMQ 4 (`amqp://...`)
* **Exchange:** `siglog.events` (tipo `topic`, durável)
* **Routing Key:** `people.<evento_snake_case>` (ex.: `people.motorista_escalado`)
* **Garantia:** *At-least-once* via Transactional Outbox (`outbox_eventos` -> `outbox_relay.py`). Consumidores devem deduplicar por `eventId`.

### Exemplo Válido — `MotoristaEscalado`

```json
{
  "eventType": "MotoristaEscalado",
  "version": "1.0",
  "eventId": "550e8400-e29b-41d4-a716-446655440000",
  "occurredAt": "2026-03-02T06:00:00Z",
  "producer": "siglog-people",
  "payload": {
    "alocacaoId": "1",
    "escalaId": "1",
    "motoristaId": "1",
    "veiculoId": "1",
    "viagemId": "VG-2026-089",
    "inicioJornadaAt": "2026-03-02T06:00:00",
    "fimPrevistoAt": "2026-03-02T14:00:00",
    "cnhCategoria": "E"
  }
}
```

## 2. Eventos Publicados por `siglog-people`

| Evento (`eventType`) | Routing Key | Gatilho | Consumidores |
| :--- | :--- | :--- | :--- |
| **`MotoristaEscalado`** | `people.motorista_escalado` | Alocação aceita (`POST /allocations`) | `siglog-fleet`, `siglog-track` |
| **`JornadaIniciada`** | `people.jornada_iniciada` | Início de jornada (`POST /journeys/start`) | `siglog-track` |
| **`JornadaFinalizada`** | `people.jornada_finalizada` | Fim de jornada (`POST /journeys/{id}/finish`) | `siglog-track`, `siglog-finance` |
| **`DescansoRegistrado`** | `people.descanso_registrado` | Descanso validado (`POST /rest-periods`) | Auditoria / Compliance |
| **`CertificacaoAtualizada`** | `people.certificacao_atualizada` | Certificação criada/renovada | Auditoria / RH |
| **`ConflitoDeJornadaDetectado`** | `people.conflito_de_jornada_detectado` | Tentativa de alocação bloqueada (422) | Auditoria / Alertas |

## 3. Eventos Consumidos por `siglog-people` (Fila `people.eventos` + DLQ `people.eventos.dlq`)

| Evento (`eventType`) | Routing Key | Produtor | Efeito no `siglog-people` |
| :--- | :--- | :--- | :--- |
| `RotaOtimizada` | `fleet.rota_otimizada` | `siglog-fleet` | Registra demanda de rota no feed operacional |
| `ViagemIniciada` | `fleet.viagem_iniciada` | `siglog-fleet` | Atualiza visibilidade da viagem do motorista |
| `SinistroRegistrado` | `track.sinistro_registrado` | `siglog-track` | Registra alerta de sinistro no feed operacional |
| `SensorTemperaturaAlerta` | `track.sensor_temperatura_alerta` | `siglog-track` | Registra alerta IoT associado à viagem |
| `EntregaAvaliada` | `customer.entrega_avaliada` | `siglog-customer` | Registra avaliação operacional da entrega |
| `CargaExpedida` | `wms.carga_expedida` | `siglog-wms` | Registra expedição para planejamento de turno |
