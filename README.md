# JornadaLog SIG 4.1 People — Release 4.1 Enterprise

**Módulo de Gestão de Pessoas, Jornada, Escalas e Alocação Logística**  
*Squad 05 — Workshop Integrado de Engenharia de Software*

---

## 1. Identificação do Projeto e Atribuições do Trio (Squad 05)

Este repositório consolida o módulo **SIG-Log People**, componente corporativo responsável pela gestão unificada de profissionais, qualificações, turnos operacionais, conformidade legal de descansos (CLT Art. 66/67) e emissão de eventos assíncronos no padrão **Transactional Outbox**.

| Integrante | Papel no Projeto | Principais Entregas e Responsabilidades |
| :--- | :--- | :--- |
| **João** | **Frontend & Engenharia de Documentação** | Interface web desacoplada (`static/`), formulários com validação defensiva (máscara de CPF, CNH limpa), integração com endpoints reais na **porta 5005**, motor visual de descanso CLT, simulador de alocação e consolidação do `README.md`. |
| **Brenner** | **Banco de Dados, Docker & Infraestrutura** | Modelagem relacional PostgreSQL 18, migrations versionadas (000 a 003), seeds de dados, orquestração via Docker Compose, mensageria RabbitMQ 4, telemetria (Prometheus, Grafana, Jaeger, OTel Collector) e persistência SQL. |
| **Aughusto** | **Domínio, API REST & Testes Automatizados** | Arquitetura em camadas (DDD), implementação dos casos de uso `UC01` a `UC10`, especificação `openapi.yaml`, motor de regras de alocação, suite de 105 testes automatizados (unitários, integração e contrato) e evento `MotoristaEscalado`. |

---

## 2. Arquitetura do Sistema e Pilha Tecnológica

O backend adota os princípios de **Domain-Driven Design (DDD)** estruturado em quatro camadas estritamente desacopladas:

```
src/
├── domain/            # Entidades puras, regras de negócio invariantes e eventos
├── application/       # Casos de uso (UC01–UC10), portas e contratos de repositório
├── infrastructure/    # Persistência (PostgreSQL / Memória) e publicadores de eventos (Outbox / RabbitMQ)
└── api/               # Controladores Flask, serializadores e tratamento uniforme de erros
```

### Tecnologias Utilizadas:
* **Linguagem & Framework:** Python 3.12+, Flask 3.x, Psycopg 3.
* **Persistência & Mensageria:** PostgreSQL 18, RabbitMQ 4 (Management & AMQP).
* **Observabilidade:** Prometheus, Grafana, OpenTelemetry Collector, Jaeger Tracing.
* **Frontend:** Vanilla JavaScript (ES6+ modular e desacoplado), HTML5 semântico, CSS3 corporativo (Design System SIG-Log).
* **Testes & Governança:** Pytest, Unittest, validação estrita contra `openapi.yaml`.

---

## 3. Estrutura de Diretórios

```
.
├── database/                    # Migrations e scripts SQL do banco de dados
│   ├── migrations/              # Scripts 000 a 003 (estrutura, descansos e alocações)
│   └── scripts/                 # Executores de migrations e seeds em Python
├── monitoring/                  # Configurações de observabilidade (Prometheus, Grafana, OTel)
├── siglog-people-backend_BD/    # Código-fonte oficial do backend consolidado (DDD)
│   ├── src/                     # Camadas domain, application, infrastructure, api
│   ├── tests/                   # 105 testes (unitários, integração e contrato OpenAPI)
│   └── openapi.yaml             # Contrato definitivo OpenAPI 3.0
├── static/                      # Interface Web Corporativa do Frontend (João)
│   ├── css/app.css              # Estilos visuais e componentes corporativos
│   ├── js/api.js                # Camada desacoplada de comunicação HTTP (Porta 5005)
│   ├── js/app.js                # Controladores de UI, máscaras e validação defensiva
│   └── index.html               # Aplicação SPA executiva com navegação por perfil
├── docker-compose.yml           # Orquestração dos serviços de infraestrutura
├── .env.example                 # Modelo de variáveis de ambiente
└── README.md                    # Documentação consolidada da entrega
```

---

## 4. Instruções Passo a Passo de Instalação e Execução

### 4.1. Pré-requisitos
* **Python 3.12+** instalado.
* **Git** instalado.
* **Docker Desktop** (necessário para persistência PostgreSQL e observabilidade).

### 4.2. Preparação do Ambiente Virtual Python
Abra o terminal (PowerShell no Windows ou Bash no Linux) na raiz do projeto:

```powershell
# Criação do ambiente virtual
python -m venv .venv

# Ativação do ambiente virtual
# No Windows (PowerShell):
.\.venv\Scripts\Activate.ps1
# No Linux / macOS:
source .venv/bin/activate

# Instalação das dependências oficiais
pip install -r siglog-people-backend_BD/requirements.txt
```

### 4.3. Configuração de Variáveis de Ambiente
Copie o arquivo de exemplo e defina suas credenciais:

```powershell
# Windows PowerShell:
Copy-Item .env.example .env

# Linux / macOS:
cp .env.example .env
```

---

## 5. Modos de Execução da Aplicação

### MODO A: Automático no Windows via `.bat` (Entrega em ZIP / Qualquer Máquina)
Basta abrir o **Docker Desktop** e dar um duplo clique em **`INICIAR_E_VALIDAR.bat`** na raiz do projeto (ou executar pelo terminal):
* Cria `.env` se não existir, detecta automaticamente banco local Docker ou Supabase (`DATABASE_URL`), sobe os containers, aplica migrations `000`–`003` + seeds (`001` iniciais + `002` demonstração), valida `/health`, `/drivers`, `/metrics` e os testes dentro do container, abre `http://localhost:5005` e oferece opção de abrir túnel público (`cloudflared`).
* Para gerar o pacote `.zip` limpo de entrega: `powershell -ExecutionPolicy Bypass -File scripts/gerar_zip.ps1` (gera em `dist/SIGLog_People_Squad05_Entrega.zip`).

### MODO B: Tudo em Containers Docker (Manual — API + Frontend + PostgreSQL + RabbitMQ)
Com um único comando na raiz do repositório, o Docker Compose sobe o banco PostgreSQL 18, aplica automaticamente as migrations `000`–`003` e seeds (`db-init`), inicia a API + Frontend na porta `5005` (`siglog-people-api`), o worker `outbox-relay` conectado ao RabbitMQ e toda a stack de monitoramento:

```powershell
# Na raiz do repositório (sobe Postgres, Migrations/Seeds, RabbitMQ, Outbox Relay e API+Front):
Copy-Item .env.example .env   # (opcional: já há defaults configurados)
docker compose up --build -d

# Opcional: subir também Prometheus, Grafana, Jaeger e OTel Collector:
docker compose --profile monitoring up -d
```

### MODO C: Banco Compartilhado na Nuvem (Supabase) + Túnel Público (Cloudflare)
Para que qualquer máquina compartilhe os mesmos dados na nuvem:
1. Configure `DATABASE_URL` no `.env` com a string do *Session Pooler* do Supabase (`?sslmode=require`).
2. Rode `docker compose -f docker-compose.supabase.yml up --build -d` (ou execute `INICIAR_E_VALIDAR.bat`).
3. Para gerar URL pública HTTPS temporária: `cloudflared tunnel --url http://localhost:5005` (detalhes em [`docs/infra/SUPABASE.md`](docs/infra/SUPABASE.md)).

* Interface Web + API REST: **`http://localhost:5005`**
* Saúde da API: **`http://localhost:5005/health`**
* Métricas Prometheus: **`http://localhost:5005/metrics`**
* Verificar containers ativos: `docker compose ps`

---

### MODO D: Execução Local em Memória (Rápida / Sem Docker)
Ideal para testes unitários ou validação rápida sem subir containers:

```powershell
cd siglog-people-backend_BD
python -m src.api.app
```

* O servidor Flask iniciará em **`http://localhost:5005`** com `PERSISTENCE=memory`.

---

### MODO E: Backend Local apontando para PostgreSQL em Docker
Caso deseje rodar o Python fora do container contra o PostgreSQL do Docker:

```powershell
docker compose up -d postgres rabbitmq
python siglog-people-backend_BD/database/scripts/executar_migrations.py
python siglog-people-backend_BD/database/scripts/executar_seeds.py

# No Windows (PowerShell):
cd siglog-people-backend_BD
$env:PERSISTENCE="postgres"; $env:POSTGRES_PASSWORD="siglog123"; python -m src.api.app

# No Linux / macOS:
cd siglog-people-backend_BD
PERSISTENCE=postgres POSTGRES_PASSWORD=siglog123 python3 -m src.api.app
```

---

## 6. Acesso e Utilização da Interface Frontend (`static/`)

Com o backend Flask em execução na porta `5005`, o frontend integrado é servido diretamente na rota raiz:

1. **Acesso Direto Integrado (Recomendado):**
   Acesse diretamente no seu navegador: **`http://localhost:5005`**
   * O servidor Flask entrega o `index.html` da pasta `static/` e seus recursos de estilo e scripts (`css/app.css`, `js/api.js`, `js/app.js`) com cabeçalhos de CORS (`Access-Control-Allow-Origin: *`) configurados.

2. **Abertura Local Alternativa:**
   * Caso prefira um servidor de desenvolvimento desacoplado: `python -m http.server 3000 --directory static` (acesso em `http://localhost:3000`).
   * Ou abertura direta do arquivo `static/index.html` no seu navegador.

### Credenciais e Perfis de Acesso Homologados:
* **E-mail:** `operador.rh@siglog.corp` | **Senha:** *(qualquer senha de domínio)*
* **Perfis disponíveis:**
  * `Operador de RH` (Gestão de quadro e descansos)
  * `Gestor de Tráfego` (Escalas e alocações)
  * `Auditor de Compliance` (Auditoria de conflitos)

---

## 7. Mapeamento de Portas e Serviços Disponíveis

| Serviço | Endereço / URL | Finalidade |
| :--- | :--- | :--- |
| **Flask API (SIG-Log People)** | `http://localhost:5005` | Endpoints REST oficiais do domínio e contrato OpenAPI |
| **PostgreSQL 18** | `localhost:5432` | Banco relacional corporativo (`RH_Jornada`) |
| **RabbitMQ Management** | `http://localhost:15672` | Painel web de filas, exchanges e eventos de mensageria |
| **RabbitMQ Protocolo AMQP** | `localhost:5672` | Barramento de mensageria para o padrão Outbox |
| **Prometheus** | `http://localhost:9090` | Coleta e consulta de métricas de telemetria |
| **Grafana** | `http://localhost:3000` | Dashboards operacionais e visualização integrada |
| **Jaeger Tracing** | `http://localhost:16686` | Rastreabilidade distribuída e tracing de requisições |
| **OpenTelemetry Collector** | `localhost:4317` / `4318` | Receptor central de telemetria OTLP (gRPC / HTTP) |

---

## 8. Contrato Oficial da API (OpenAPI 3.0 / Porta 5005)

Todos os endpoints operam com requisições e respostas no padrão JSON e tratam erros pelo envelope padronizado `{"error": {"code": "...", "message": "..."}}`.

| Método | Endpoint | Caso de Uso | Descrição do Contrato |
| :--- | :--- | :--- | :--- |
| `GET` | `/health` | Geral | Verificação de integridade e prontidão da API |
| `GET` | `/drivers` | `UC01` | Consulta e listagem do quadro unificado de profissionais |
| `POST` | `/drivers` | `UC01` | Cadastro de profissional (`nome`, `cpf`, `tipo`, `cnh_categoria`) |
| `GET` | `/drivers/{id}` | `UC01` | Detalhes cadastrais de um profissional específico |
| `POST` | `/drivers/{id}/certifications` | `UC02` | Registro de certificação operacional (`tipo`, `validade`, `emitida_em`) |
| `GET` | `/drivers/{id}/availability` | `UC03` | Consulta das janelas de disponibilidade do colaborador |
| `POST` | `/drivers/{id}/availability` | `UC03` | Cadastro de janela de disponibilidade ou folga programada |
| `POST` | `/vehicles` | Apoio | Registro de veículo de frota com exigências de habilitação |
| `POST` | `/shifts` | `UC04` | Criação de turno operacional com intervalo regulamentar |
| `POST` | `/schedules` | `UC05` | Planejamento de grade de escala por data e turno |
| `GET` | `/schedules/{id}` | `UC10` | Consulta de escala com turno associado e alocações vinculadas |
| `GET` | `/schedules/{id}/conflicts` | `UC09` | Detecção automatizada de conflitos de horário na escala |
| `POST` | `/allocations/validate` | `UC06/07/09` | Validação prévia de motorista, veículo e escala contra as regras de negócio |
| `POST` | `/allocations` | `UC08` | Homologação da escala e publicação do evento **`MotoristaEscalado`** |
| `POST` | `/rest-periods/validate` | `UC07` | Validação de descanso regulamentar interjornada (Art. 66/67 CLT) |
| `POST` | `/rest-periods` | `UC07` | Registro de período de descanso de motorista |
| `POST` | `/journeys/validate` | `UC06` | Validação de limite diário de horas contínuas de condução |
| `POST` | `/journeys/start` | Apoio | Abertura de jornada de trabalho em tempo real |
| `POST` | `/journeys/{id}/finish` | Apoio | Encerramento de jornada e cômputo de horas trabalhadas |
| `GET` | `/integrations/status` | Integração | Status de conexão REST/RabbitMQ com `siglog-wms`, `siglog-track` e `siglog-customer` |
| `GET` | `/integrations/feed` | Integração | Feed operacional de sinistros/alertas IoT (`Track`), pedidos (`Customer`) e eventos RabbitMQ |
| `GET` | `/metrics` | Telemetria | Métricas HTTP e de domínio no formato Prometheus |

### Conexão com as APIs dos Outros Squads (`ads_universo_siglog`)
Defina no `.env` ou no `docker-compose.yml`:
* `TRACK_BASE_URL` (padrão container: `http://host.docker.internal:8003`, local: `http://localhost:8003`) + `TRACK_API_KEY=dev-people`
* `WMS_BASE_URL` (padrão container: `http://host.docker.internal:8001`, local: `http://localhost:8001`)
* `CUSTOMER_BASE_URL` (padrão container: `http://host.docker.internal:8006`, local: `http://localhost:8006`) + `CUSTOMER_API_KEY=<chave>`
* **Mensageria RabbitMQ (`siglog.events`):** publica com envelope corporativo de 6 chaves e routing key `people.motorista_escalado` (consumida pelo `siglog-track`), e consome eventos na fila `people.eventos` (DLQ `people.eventos.dlq`).

---

## 9. Regras de Negócio e Invariantes Legais Implementadas

1. **Interjornada Mínima Obrigatória (Art. 66 da CLT):**
   * O motorista deve obrigatoriamente usufruir de no mínimo **11 horas consecutivas** de descanso entre duas jornadas de trabalho.
   * O motor de regras rejeita qualquer escala ou alocação que viole esse intervalo com o código `DESCANSO_INSUFICIENTE`.
2. **Descanso Semanal Remunerado (Art. 67 da CLT):**
   * Prevenção de jornadas consecutivas sem descanso periódico.
3. **Compatibilidade de Categoria de CNH:**
   * O motorista deve possuir categoria de CNH compatível com a exigida pelo veículo alocado (`A`, `B`, `C`, `D`, `E`). Se incompatível, emite `CNH_INCOMPATIVEL`.
4. **Vigência de Certificações Operacionais:**
   * Certificações obrigatórias (ex.: MOPP para produtos perigosos) são validadas na data da alocação. Caso vencidas, geram o bloqueio `CERTIFICACAO_VENCIDA`.
5. **Prevenção de Dupla Alocação / Sobreposição:**
   * Nem o motorista nem o veículo podem estar vinculados a viagens ou jornadas simultâneas (`CONFLITO_MOTORISTA` e `CONFLITO_VEICULO`).
6. **Padrão Transactional Outbox:**
   * Toda alocação confirmada com sucesso gera atomicamente na tabela `outbox_eventos` o evento de domínio **`MotoristaEscalado`**, garantindo entrega garantida ao barramento RabbitMQ mesmo em caso de falha de rede temporária.

---

## 10. Execução dos Testes Automatizados

A suíte de testes cobre regras de negócio de domínio, casos de uso, repositórios e conformidade com a especificação OpenAPI:

```powershell
# Execução da suíte completa de 105 testes:
python -m unittest discover -s siglog-people-backend_BD/tests -t siglog-people-backend_BD
```

Todos os 105 testes devem passar com resultado `OK`.

---

## 11. Roteiro de Aceite e Demonstração do MVP (5 Áreas Críticas)

Ao executar o sistema, valide o fluxo de ponta a ponta na interface:

1. **Painel Executivo (Dashboard & KPIs):**
   * Observe os contadores em tempo real carregados a partir do banco e a indicação de `● Cluster Online (Porta 5005)`.
2. **Simulador de Descanso (Art. 66 CLT):**
   * No Dashboard, mantenha o ID do motorista preenchido e clique em **"Auditar Descanso Regulamentar"**.
   * Teste com intervalo de 11h (retorna conformidade verde) e altere para menos de 11h (retorna bloqueio preventivo vermelho com código `DESCANSO_INSUFICIENTE`).
3. **Quadro de Pessoas (Gestão de Profissionais):**
   * Clique em **"+ Cadastrar Profissional"**.
   * Insira Nome, CPF com máscara válida (ex.: `529.982.247-25`), selecione `Motorista` e CNH `E`.
   * Confirme e veja o novo registro persistido na tabela com status operacional e CNH.
4. **Central de Alocação & Escalas:**
   * Navegue para a aba **"Alocações & Escalas"**.
   * Preencha ID do Motorista (`1`), ID do Veículo (`1`) e ID da Escala (`1`).
   * Clique em **"Confirmar e Registrar Alocação (Outbox)"** e verifique o toast de sucesso confirmando a geração do evento `MotoristaEscalado`.
5. **Auditoria de Conflitos (UC09):**
   * Acesse a aba **"Auditoria de Conflitos"**.
   * Consulte a Escala `#1` para auditar conformidade de invariantes e descansos da operação.

---

## 12. Documentação Complementar & Trabalho em Equipe

- [Atribuições e GitFlow](docs/ATRIBUICOES_E_GITFLOW.md)
- [Ambiente Local](docs/infra/AMBIENTE_LOCAL.md)
- [Diagrama Entidade-Relacionamento](docs/infra/DER.md)
