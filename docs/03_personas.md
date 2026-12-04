# Personas, Matriz CSD e Mapa de Empatia — SIG-Log People

## 1. Personas Principais

### Persona 1: Carla Mendes — Analista / Operadora de RH
* **Perfil:** 32 anos, responsável pelo cadastro de motoristas, controle de CNH e vencimento de certificações obrigatórias (MOPP, NR-11).
* **Dores:** Planilhas desconectadas e dificuldade para identificar rapidamente quem está com certificação vencida ou indisponível.
* **Necessidades:** Cadastro ágil com validação de CPF e visualização clara do status operacional de cada profissional.

### Persona 2: Marcos Ribeiro — Gestor de Tráfego e Escalas
* **Perfil:** 41 anos, coordena turnos e aloca motoristas e veículos diariamente nos centros de distribuição.
* **Dores:** Descobrir conflitos de horário ou falta de descanso apenas depois da viagem já ter sido despachada.
* **Necessidades:** Validação preventiva imediata ao escalar e garantia de que o setor de Frota (Fleet) receba o evento `MotoristaEscalado`.

### Persona 3: Helena Costa — Auditora de Compliance Trabalhista
* **Perfil:** 37 anos, monitora conformidade com a CLT (Art. 66/67) e Lei 13.103/2015.
* **Dores:** Falta de trilha auditável de recusas de escala e intervalos de descanso interjornada.
* **Necessidades:** Simulador rápido de descanso de 11h e painel de auditoria de conflitos por escala.

## 2. Matriz CSD (Certezas, Suposições e Dúvidas)
* **Certezas:**
  * O descanso interjornada mínimo é de 11 horas consecutivas.
  * Toda alocação precisa pertencer a uma escala válida e vincular motorista e veículo compatíveis.
  * Eventos de alocação devem chegar ao Squad Fleet via RabbitMQ com garantia *at-least-once*.
* **Suposições:**
  * A maior parte dos conflitos ocorre em trocas de turno noturno/madrugada.
  * Alertas visuais antes da submissão reduzem retrabalho dos operadores de tráfego.
* **Dúvidas (validadas durante o projeto):**
  * Como tratar o cadastro de veículos sem acoplamento síncrono ao Fleet? Resolvido com réplica local `POST /vehicles` no bounded context de People.

## 3. Mapa de Empatia (Resumo do Operador)
* **O que vê:** Telas de escalas, alertas de vencimento de CNH/MOPP e fila de conflitos.
* **O que ouve:** Cobranças por atrasos de saída de carga e exigências legais do jurídico.
* **O que pensa e sente:** Receio de aprovar uma escala ilegal sem perceber.
* **O que faz:** Simula elegibilidade e descanso antes de confirmar a alocação.
