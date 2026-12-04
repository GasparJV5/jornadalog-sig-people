# Modelagem DDD — SIG-Log People (Squad 05)

## 1. Bounded Context
**Contexto Delimitado:** `Gestão de Pessoas, Jornada e Escalonamento (SIG-Log People)`.  
Responsável exclusivamente pelo ciclo de vida operacional de colaboradores (motoristas e operadores), suas qualificações, janelas de disponibilidade, turnos, escalas, registro de jornadas/descansos e validação de alocações.

## 2. Linguagem Ubíqua e Agregados

| Tipo | Elemento | Responsabilidade Principal |
| :--- | :--- | :--- |
| **Entidade / Raiz** | `Funcionario` (`Motorista`, `Operador`) | Identidade (CPF único), status ativo/inativo, categoria CNH e coleção de `Certificacao`. |
| **Value Object** | `Periodo` | Intervalo fechado `[inicio, fim)` em UTC com cálculo de duração em horas e detecção de sobreposição. |
| **Value Object** | `Certificacao` | Tipo (`MOPP`, `NR-11`), validade, status ativa/suspensa e verificação de vigência em uma data. |
| **Entidade** | `Disponibilidade` | Janela positiva (`disponivel=True`) ou bloqueio (`disponivel=False`) associada a um funcionário. |
| **Entidade** | `Turno` & `Escala` | Definição de horário padrão e grade diária onde ocorrem as alocações. |
| **Agregado** | `Alocacao` | Vincula `motorista_id`, `veiculo_id`, `escala_id`, `periodo` e `viagem_id` após aprovação do `MotorDeRegras`. |
| **Entidade** | `Jornada` & `Descanso` | Execução real da jornada (`entrada_real`/`saida_real`) e registro de descansos regulamentares. |
| **Entidade (Réplica)** | `Veiculo` | Réplica local no contexto People contendo `placa`, `cnh_exigida` e `certificacoes_exigidas`. |

## 3. Invariantes do Motor de Regras (`src/domain/rules.py`)
1. `RegraDisponibilidade`: funcionário ativo, sem bloqueio e com janelas disponíveis cobrindo 100% do período.
2. `RegraHabilitacaoECertificacao`: categoria CNH compatível (`E >= D >= C >= B`; `A` exclusiva) e certificações exigidas válidas e ativas até o fim do período.
3. `RegraDescanso`: intervalo mínimo de **11h** antes e depois em relação às alocações/jornadas existentes.
4. `RegraJornada`: duração máxima da alocação/jornada de **10h**.
5. `RegraConflito`: ausência de sobreposição temporal para o mesmo motorista ou mesmo veículo.

## 4. Comandos e Eventos de Domínio
* **Comandos:** `CadastrarFuncionario`, `RegistrarCertificacao`, `RegistrarDisponibilidade`, `CriarTurno`, `CriarEscala`, `ValidarJornada`, `ValidarDescanso`, `AlocarMotorista`, `DetectarConflitosDaEscala`, `ConsultarEscala`.
* **Eventos:** `MotoristaEscalado`, `JornadaIniciada`, `JornadaFinalizada`, `DescansoRegistrado`, `CertificacaoAtualizada`, `ConflitoDeJornadaDetectado`.
