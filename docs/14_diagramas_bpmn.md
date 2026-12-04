# Diagramas BPM / BPMN — SIG-Log People (Squad 05)

Documentação visual dos processos de negócio de **RH, Jornada & Escalonamento**, alinhada aos Casos de Uso (`UC01` a `UC10`) e ao Motor de Regras do Anexo A.

---

## 1. Processo BPMN: Alocação de Motorista e Validação de Regras (UC06, UC07, UC08, UC09)

```mermaid
flowchart TD
    Start((Início: Solicitação de Escala)) --> SelectDriver[Gestor seleciona Motorista/Operador e Turno]
    SelectDriver --> CheckAvail{Motorista está disponível? UC03}

    CheckAvail -- Não --> ConflictAvail[Registrar Conflito: Indisponível - UC09]
    CheckAvail -- Sim --> CheckCert{Certificação compatível e válida? UC02}

    CheckCert -- Não --> ConflictCert[Registrar Conflito: Certificação Inválida - UC09]
    CheckCert -- Sim --> CheckRest{Descanso mínimo cumprido? UC07}

    CheckRest -- Não --> ConflictRest[Registrar Conflito: Descanso Insuficiente - UC09]
    CheckRest -- Sim --> CheckShift{Jornada dentro do limite legal? UC06}

    CheckShift -- Não --> ConflictShift[Registrar Conflito: Excesso de Jornada - UC09]
    CheckShift -- Sim --> Approve[Confirmar Alocação na Escala - UC08]

    ConflictAvail --> EmitConflict([Evento: ConflitoDeJornadaDetectado])
    ConflictCert --> EmitConflict
    ConflictRest --> EmitConflict
    ConflictShift --> EmitConflict
    EmitConflict --> NotifyUI[Exibir Alerta de Bloqueio na UI]
    NotifyUI --> EndBlock((Fim: Alocação Bloqueada))

    Approve --> EmitEvent([Evento RabbitMQ: MotoristaEscalado])
    EmitEvent --> NotifyFleet[Squad Fleet consome alocação]
    NotifyFleet --> EndOk((Fim: Escala Confirmada))
```

---

## 2. Macrofluxo: Cadastro de Pessoas e Planejamento de Escalas (UC01–UC05)

```mermaid
flowchart LR
    subgraph RH [Analista de RH / Gestor]
        A((Início)) --> B[Cadastrar Funcionário - UC01]
        B --> C[Vincular Cargo e CNH]
        C --> D[Registrar Certificações e Validades - UC02]
        D --> E[Definir Janelas de Disponibilidade - UC03]
    end

    subgraph Planejamento [Planejamento Operacional]
        E --> F[Criar Turnos Padrão - UC04]
        F --> G[Montar Grade de Escala - UC05]
        G --> H((Pronto para Alocação))
    end
```

---

## 3. Sequência de Execução de Jornada e Descanso (UC06–UC07)

```mermaid
sequenceDiagram
    actor M as Motorista / Operador
    participant UI as Frontend (SIG-Log People)
    participant API as Backend Flask (Motor de Regras)
    participant MQ as RabbitMQ (Outbox Relay)

    M->>UI: Inicia turno na escala (UC10)
    UI->>API: POST /journeys/start
    API->>MQ: Publica evento JornadaIniciada
    API-->>UI: Status: Em Jornada

    M->>UI: Finaliza turno / Registra parada
    UI->>API: POST /journeys/finish
    API->>API: Calcula tempo mínimo de interjornada (11h - UC07)
    API->>MQ: Publica evento JornadaFinalizada
    API-->>UI: Bloqueia novas alocações até fim do descanso
```
