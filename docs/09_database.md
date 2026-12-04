# Banco de Dados e Persistência — SIG-Log People

## 1. Estratégia Database-per-Service
O módulo utiliza banco PostgreSQL 18 exclusivo (`RH_Jornada`), isolado dos demais Squads da plataforma SIG-Log. Em testes automatizados unitários e de contrato, o container de injeção seleciona `PERSISTENCE=memory` para execução rápida e determinística sem dependências externas.

## 2. Migrations Versionadas (`000` a `003`)
As migrations residem em `database/migrations/` e `siglog-people-backend_BD/database/migrations/`:
1. `000_controle_migrations.sql`: tabela `controle_migrations` para rastreio idempotente das versões aplicadas.
2. `001_criacao_estrutura.sql`: tabelas `cargos`, `funcionarios`, `certificacoes`, `funcionario_certificacoes`, `disponibilidades`, `turnos`, `escalas`, `alocacoes`, `registros_jornada`, `outbox_eventos` e índices de consulta.
3. `002_veiculos_descansos.sql`: tabelas `veiculos` e `descansos`.
4. `003_requisitos_alocacao.sql`: adiciona `veiculo_id` e `viagem_id` em `alocacoes`, `cnh_exigida` em `veiculos`, tabela `veiculo_certificacoes_exigidas` e colunas `cpf` (UNIQUE) e `cnh_categoria` em `funcionarios`.

## 3. Seeds Obrigatórios (`001_dados_iniciais.sql`)
* **Cargos:** `Motorista`, `Operador`, `Supervisor`, `Auxiliar`.
* **Certificações base:** `CNH`, `Curso de Direcao Defensiva`, `Operacao de Equipamentos`.
* **Turnos padrão:** `Manha` (`06:00`–`14:00`), `Tarde` (`14:00`–`22:00`), `Noite` (`22:00`–`06:00`).

## 4. Execução Automatizada
No ambiente Docker (`docker-compose.yml`), o serviço `db-init` aguarda o `healthcheck` do PostgreSQL e aplica automaticamente todas as migrations e seeds antes de iniciar a API e o `outbox-relay`.
