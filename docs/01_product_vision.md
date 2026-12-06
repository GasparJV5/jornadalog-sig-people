# Visão do Produto e Project Charter — SIG-Log People (Squad 05)

## 1. Visão do Produto
Para gestores de RH, coordenadores de tráfego e auditores de operações logísticas da plataforma **SIG-Log** que precisam escalar motoristas e operadores em operações multimodais sem riscos trabalhistas ou operacionais, o **SIG-Log People** é o módulo corporativo de gestão de pessoas, jornada e escalonamento que valida automaticamente disponibilidade, certificações, categoria de CNH e descanso interjornada (Art. 66/67 da CLT e Lei 13.103/2015) antes de confirmar qualquer alocação, integrando-se em tempo real ao ecossistema via APIs REST e eventos RabbitMQ.

## 2. Problema
A operação logística multimodal enfrenta falhas recorrentes quando o escalonamento de motoristas é feito manualmente ou sem vínculo direto com regras legais e qualificações:
* Alocação de motoristas com **descanso interjornada inferior a 11h** (violação do Art. 66 da CLT e Lei 13.103/2015).
* Escalamento de profissionais com **CNH incompatível** ou **certificação vencida** (ex.: MOPP para cargas perigosas).
* Sobreposição de jornadas e dupla alocação de motoristas ou veículos.
* Falta de rastreabilidade confiável entre RH e Gestão de Frota (Squad Fleet).

## 3. Objetivos do Módulo (KPIs de Sucesso)
1. **100% de bloqueio preventivo** de alocações que violem descanso mínimo (11h), limite de jornada (10h), CNH ou certificações exigidas.
2. **Garantia de entrega de eventos** de escala (`MotoristaEscalado`) usando padrão *Transactional Outbox* com PostgreSQL 18 e RabbitMQ.
3. **Observabilidade ponta a ponta** com logs JSON estruturados, métricas Prometheus (`/metrics`), dashboards Grafana e tracing distribuído (OpenTelemetry + Jaeger).

## 4. Escopo Oficial (Squad 05)
* **Incluído:** Cadastro de motoristas e operadores (`UC01`), certificações (`UC02`), janelas de disponibilidade (`UC03`), turnos (`UC04`), escalas (`UC05`), validação de jornada (`UC06`) e descanso (`UC07`), motor de alocação (`UC08`), detecção de conflitos (`UC09`), consulta de escala (`UC10`), interface web (`static/`), Docker Compose e pipeline CI/CD.
* **Fora de escopo (outros Squads):** Roteirização e manutenção de frota (Fleet), telemetria IoT de carga (Tracking), faturamento/folha de pagamento (Financeiro).
