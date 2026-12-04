# DER — JornadaLog SIG 4.1 People

## 1. Objetivo

Este documento apresenta o Diagrama Entidade-Relacionamento (DER) atualizado do banco de dados `RH_Jornada`, desenvolvido em PostgreSQL 18 (migrations `000` a `003`).

## 2. Diagrama Entidade-Relacionamento

```mermaid
erDiagram
    CARGOS ||--o{ FUNCIONARIOS : possui
    FUNCIONARIOS ||--o{ FUNCIONARIO_CERTIFICACOES : possui
    CERTIFICACOES ||--o{ FUNCIONARIO_CERTIFICACOES : identifica
    FUNCIONARIOS ||--o{ DISPONIBILIDADES : informa
    TURNOS ||--o{ ESCALAS : define
    ESCALAS ||--o{ ALOCACOES : contem
    FUNCIONARIOS ||--o{ ALOCACOES : recebe
    VEICULOS ||--o{ ALOCACOES : alocado_em
    VEICULOS ||--o{ VEICULO_CERTIFICACOES_EXIGIDAS : exige
    CERTIFICACOES ||--o{ VEICULO_CERTIFICACOES_EXIGIDAS : requerida_por
    ALOCACOES ||--o{ REGISTROS_JORNADA : gera
    FUNCIONARIOS ||--o{ DESCANSOS : possui

    CARGOS {
        bigint id PK
        varchar nome UK
        text descricao
        boolean ativo
    }

    FUNCIONARIOS {
        bigint id PK
        varchar matricula UK
        varchar nome
        varchar cpf UK
        char cnh_categoria
        varchar email UK
        bigint cargo_id FK
        date data_admissao
        varchar status
    }

    CERTIFICACOES {
        bigint id PK
        varchar nome UK
        text descricao
        boolean obrigatoria
    }

    FUNCIONARIO_CERTIFICACOES {
        bigint id PK
        bigint funcionario_id FK
        bigint certificacao_id FK
        varchar numero_certificado
        date emitida_em
        date validade_ate
        varchar status
    }

    DISPONIBILIDADES {
        bigint id PK
        bigint funcionario_id FK
        smallint dia_semana
        time hora_inicio
        time hora_fim
        date vigencia_inicio
        date vigencia_fim
        boolean disponivel
    }

    TURNOS {
        bigint id PK
        varchar nome UK
        time hora_inicio
        time hora_fim
        integer intervalo_minutos
        boolean ativo
    }

    ESCALAS {
        bigint id PK
        date data_escala
        bigint turno_id FK
        varchar setor
        varchar status
    }

    ALOCACOES {
        bigint id PK
        bigint escala_id FK
        bigint funcionario_id FK
        bigint veiculo_id FK
        varchar viagem_id
        time hora_inicio
        time hora_fim
        varchar status
    }

    REGISTROS_JORNADA {
        bigint id PK
        bigint alocacao_id FK
        timestamp entrada_real
        timestamp saida_real
        integer intervalo_minutos
    }

    VEICULOS {
        bigint id PK
        varchar placa UK
        varchar modelo
        varchar marca
        integer ano
        char cnh_exigida
        varchar status
    }

    VEICULO_CERTIFICACOES_EXIGIDAS {
        bigint veiculo_id PK,FK
        bigint certificacao_id PK,FK
    }

    DESCANSOS {
        bigint id PK
        bigint funcionario_id FK
        timestamp inicio_descanso
        timestamp fim_descanso
        text observacoes
        timestamp criado_em
    }

    OUTBOX_EVENTOS {
        bigint id PK
        varchar tipo_evento
        bigint agregado_id
        jsonb payload
        varchar status
        timestamp criado_em
        timestamp processado_em
        integer tentativas
        text erro
    }
```

## 3. Descrição dos Relacionamentos
- **Cargos e Funcionários:** um cargo pode estar associado a vários funcionários.
- **Funcionários e Certificações:** relacionamento N:N intermediado por `funcionario_certificacoes`.
- **Veículos e Certificações Exigidas:** relacionamento N:N intermediado por `veiculo_certificacoes_exigidas` (migration `003`).
- **Escalas, Funcionários, Veículos e Alocações:** cada alocação pertence a uma escala, vincula um funcionário e um veículo (`veiculo_id`, `viagem_id` da migration `003`).
- **Alocações e Registros de Jornada:** uma alocação pode possuir registros de entrada/saída reais.
- **Funcionários e Descansos / Disponibilidades:** histórico de descansos e janelas semanais de disponibilidade.
- **Outbox de Eventos:** `outbox_eventos` armazena eventos JSONB gravados na mesma transação para entrega garantida no RabbitMQ.
