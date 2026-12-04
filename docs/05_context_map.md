# Context Map — Plataforma SIG-Log

## 1. Visão Geral de Integração
O módulo **SIG-Log People (Squad 05)** integra-se ao ecossistema corporativo **SIG-Log** preservando isolamento de banco de dados (*Database-per-Service*) e utilizando contratos OpenAPI e mensageria assíncrona via RabbitMQ (`siglog.events`).

```mermaid
flowchart LR
    PEOPLE["SIG-Log People\n(RH & Escalonamento - Squad 05)"]
    FLEET["SIG-Log Fleet\n(Frota & Roteirização)"]
    TRACK["SIG-Log Tracking\n(Telemetria IoT)"]
    FIN["SIG-Log Finance\n(Faturamento & Folha)"]
    WMS["SIG-Log WMS\n(Estoque & CD)"]
    CRM["SIG-Log CRM\n(Portal do Cliente)"]

    PEOPLE -- "Evento: MotoristaEscalado\n(RabbitMQ / Outbox)" --> FLEET
    PEOPLE -- "Eventos: JornadaIniciada / Finalizada\n(RabbitMQ)" --> TRACK
    PEOPLE -- "Eventos: JornadaFinalizada / DescansoRegistrado\n(RabbitMQ)" --> FIN
    FLEET -- "Réplica Local: POST /vehicles\n(Customer-Supplier)" --> PEOPLE
    WMS -- "Demanda de Turnos / Operadores" --> PEOPLE
    TRACK -- "Status de Viagem" --> CRM
```

## 2. Padrões de Relacionamento
* **Published Language / Open Host Service:** A API REST descrita em `openapi.yaml` e o catálogo de eventos em JSON (`docs/08_events.md`) formam a linguagem pública oficial do Squad 05.
* **Anti-Corruption Layer (ACL) / Réplica Local:** Para não depender de chamadas síncronas ao Squad Fleet durante o cálculo de alocação, People mantém uma réplica local enxuta de veículos (`POST /vehicles`) contendo apenas placa, `cnh_exigida` e `certificacoes_exigidas`.
* **Event-Driven Integration (Outbox):** O evento `MotoristaEscalado` é publicado de forma assíncrona na exchange `siglog.events` para consumo imediato pelo Squad Fleet.
