/**
 * SIG-LOG ENTERPRISE 4.1 - CONTROLADOR DE APLICAÇÃO E REGRAS
 * Gerencia autenticação de sessão, navegação entre abas, feedback ao operador,
 * integração com a API Flask oficial (porta 5005) e validação visual de invariantes.
 */

document.addEventListener('DOMContentLoaded', () => {

  // =========================================================================
  // 1. UTILITÁRIOS E MÁSCARAS DE DADOS
  // =========================================================================

  // Validador matemático de CPF oficial (regra do Ministério da Fazenda)
  function validarCPF(cpf) {
    if (!cpf) return false;
    const clean = cpf.replace(/\D/g, '');
    if (clean.length !== 11) return false;
    if (/^(\d)\1{10}$/.test(clean)) return false;

    let soma = 0;
    for (let i = 0; i < 9; i++) {
      soma += parseInt(clean.charAt(i), 10) * (10 - i);
    }
    let resto = 11 - (soma % 11);
    let digito1 = resto >= 10 ? 0 : resto;
    if (digito1 !== parseInt(clean.charAt(9), 10)) return false;

    soma = 0;
    for (let i = 0; i < 10; i++) {
      soma += parseInt(clean.charAt(i), 10) * (11 - i);
    }
    resto = 11 - (soma % 11);
    let digito2 = resto >= 10 ? 0 : resto;
    return digito2 === parseInt(clean.charAt(10), 10);
  }

  // Máscara dinâmica para campo de CPF: 000.000.000-00
  const empCpfInput = document.getElementById('empCpf');
  if (empCpfInput) {
    empCpfInput.addEventListener('input', (e) => {
      let v = e.target.value.replace(/\D/g, '');
      if (v.length > 11) v = v.substring(0, 11);
      if (v.length > 9) {
        v = v.replace(/(\d{3})(\d{3})(\d{3})(\d{1,2})/, '$1.$2.$3-$4');
      } else if (v.length > 6) {
        v = v.replace(/(\d{3})(\d{3})(\d{1,3})/, '$1.$2.$3');
      } else if (v.length > 3) {
        v = v.replace(/(\d{3})(\d{1,3})/, '$1.$2');
      }
      e.target.value = v;
    });

    // Sugere CPF de teste válido no duplo clique para agilizar testes
    empCpfInput.addEventListener('dblclick', () => {
      if (!empCpfInput.value) {
        empCpfInput.value = '529.982.247-25';
      }
    });
  }

  // Alternância de campo CNH conforme tipo de funcionário
  const empRoleSelect = document.getElementById('empRole');
  const groupEmpCnh = document.getElementById('groupEmpCnh');
  if (empRoleSelect && groupEmpCnh) {
    empRoleSelect.addEventListener('change', () => {
      if (empRoleSelect.value === 'OPERADOR') {
        groupEmpCnh.style.opacity = '0.5';
      } else {
        groupEmpCnh.style.opacity = '1';
      }
    });
  }

  // Pré-preenchimento de datas padrão para o simulador de descanso
  const valStart = document.getElementById('valStart');
  const valEnd = document.getElementById('valEnd');
  if (valStart && valEnd && !valStart.value) {
    const agora = new Date();
    agora.setMinutes(0, 0, 0);
    const inicio = new Date(agora.getTime() + 2 * 3600 * 1000);
    const fim = new Date(inicio.getTime() + 11 * 3600 * 1000); // 11h de descanso regulamentar

    const formatISOInput = (d) => {
      const pad = (n) => String(n).padStart(2, '0');
      return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
    };

    valStart.value = formatISOInput(inicio);
    valEnd.value = formatISOInput(fim);
  }

  // =========================================================================
  // 2. GESTÃO DE SESSÃO E LOGIN CORPORATIVO
  // =========================================================================
  const loginScreen = document.getElementById('loginScreen');
  const appLayout = document.getElementById('appLayout');
  const formLogin = document.getElementById('formLogin');
  const btnLogout = document.getElementById('btnLogout');

  const userNameDisplay = document.getElementById('userNameDisplay');
  const userRoleDisplay = document.getElementById('userRoleDisplay');
  const userAvatar = document.getElementById('userAvatar');

  if (formLogin) {
    formLogin.addEventListener('submit', (e) => {
      e.preventDefault();
      const email = document.getElementById('loginEmail')?.value || 'operador@siglog.corp';
      const role = document.getElementById('loginRole')?.value || 'Operador de RH';

      const rawName = email.split('@')[0].replace('.', ' ');
      const formattedName = rawName.charAt(0).toUpperCase() + rawName.slice(1);

      if (userNameDisplay) userNameDisplay.textContent = formattedName;
      if (userRoleDisplay) userRoleDisplay.textContent = role;
      if (userAvatar) userAvatar.textContent = role.substring(0, 2).toUpperCase();

      loginScreen.classList.add('hidden');
      appLayout.classList.remove('hidden');

      showFeedback(`Autenticado com sucesso no SIG-Log People (Porta 5005).`, 'success');
      bootstrapDashboard();
    });
  }

  if (btnLogout) {
    btnLogout.addEventListener('click', () => {
      appLayout.classList.add('hidden');
      loginScreen.classList.remove('hidden');
    });
  }

  // =========================================================================
  // 3. NAVEGAÇÃO ENTRE ABAS E SEÇÕES
  // =========================================================================
  const navButtons = document.querySelectorAll('.nav-item[data-tab]');
  const viewPanels = document.querySelectorAll('.view-panel');
  const currentSectionName = document.getElementById('currentSectionName');

  const tabLabels = {
    'dashboard': 'Painel Executivo',
    'employees': 'Quadro de Colaboradores',
    'allocations': 'Alocações & Escalas',
    'conflicts': 'Auditoria de Conflitos',
    'integrations': 'Ecossistema SIG-Log (Squads)'
  };

  navButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.tab;
      navButtons.forEach(b => b.classList.remove('active'));
      viewPanels.forEach(p => p.classList.remove('active'));

      btn.classList.add('active');
      const panel = document.getElementById(`view-${target}`);
      if (panel) panel.classList.add('active');

      if (currentSectionName && tabLabels[target]) {
        currentSectionName.textContent = tabLabels[target];
      }

      if (target === 'employees') loadEmployeesTable();
      if (target === 'dashboard') loadDashboardMetrics();
      if (target === 'integrations') loadIntegrationsPanel();
    });
  });

  // =========================================================================
  // 4. FEEDBACK GLOBAL E STATUS DA API
  // =========================================================================
  function showFeedback(message, type = 'success') {
    const banner = document.getElementById('feedbackBanner');
    if (!banner) return;
    banner.className = `feedback-banner ${type}`;
    banner.textContent = message;
    banner.classList.remove('hidden');
    setTimeout(() => banner.classList.add('hidden'), 5000);
  }

  async function checkApiHealth() {
    const statusDot = document.getElementById('statusDot');
    const statusLabel = document.getElementById('statusLabel');

    try {
      const res = await API.getHealth();
      if (statusDot) statusDot.className = 'pulse-dot online';
      if (statusLabel) statusLabel.textContent = `Cluster Online (Porta 5005 - ${res.service || 'siglog-people'})`;
    } catch {
      if (statusDot) statusDot.className = 'pulse-dot offline';
      if (statusLabel) statusLabel.textContent = 'API Offline (Inicie python -m src.api.app)';
    }
  }

  // =========================================================================
  // 5. CARREGAMENTO DO DASHBOARD & KPIS
  // =========================================================================
  async function loadDashboardMetrics() {
    try {
      const data = await API.getDashboard();
      const driversEl = document.getElementById('kpi-drivers');
      const schedulesEl = document.getElementById('kpi-schedules');
      const conflictsEl = document.getElementById('kpi-conflicts');
      const badgeConflict = document.getElementById('navConflictBadge');

      const driversCount = data.total_drivers ?? 0;
      const schedulesCount = data.open_schedules ?? 0;
      const conflictsCount = data.conflicts_count ?? 0;

      if (driversEl) driversEl.textContent = driversCount;
      if (schedulesEl) schedulesEl.textContent = schedulesCount;
      if (conflictsEl) conflictsEl.textContent = conflictsCount;
      if (badgeConflict) badgeConflict.textContent = conflictsCount;
    } catch {
      console.warn('Utilizando contadores locais no Dashboard.');
    }
  }

  // =========================================================================
  // 6. LISTAGEM DO QUADRO DE COLABORADORES (CONTRATO /drivers)
  // =========================================================================
  async function loadEmployeesTable() {
    const tbody = document.getElementById('employeeTableBody');
    if (!tbody) return;

    try {
      tbody.innerHTML = '<tr><td colspan="8" class="text-center">Carregando dados corporativos...</td></tr>';
      const drivers = await API.getDrivers();

      if (!drivers || drivers.length === 0) {
        tbody.innerHTML = '<tr><td colspan="8" class="text-center">Nenhum profissional cadastrado na base de dados.</td></tr>';
        return;
      }

      tbody.innerHTML = drivers.map(emp => {
        const isMotorista = emp.tipo === 'MOTORISTA';
        const tipoLabel = isMotorista ? 'Motorista' : 'Operador';
        const cnhLabel = emp.cnh_categoria ? `Cat. ${emp.cnh_categoria}` : '-';

        const certs = emp.certificacoes || [];
        const certsHtml = certs.length > 0
          ? certs.map(c => `<span class="pill pill-info" title="Validade: ${c.validade || 'N/A'}">${c.tipo}</span>`).join(' ')
          : '<span class="text-muted">Nenhuma</span>';

        const statusHtml = emp.ativo
          ? '<span class="pill pill-success">Ativo / Elegível</span>'
          : '<span class="pill pill-danger">Inativo</span>';

        return `
          <tr>
            <td><strong>#${emp.id}</strong></td>
            <td><strong>${emp.nome}</strong></td>
            <td><code>${emp.cpf}</code></td>
            <td>${tipoLabel}</td>
            <td><span class="pill pill-success">${cnhLabel}</span></td>
            <td>${certsHtml}</td>
            <td>${statusHtml}</td>
            <td>
              <button type="button" class="btn btn-sm btn-ghost" onclick="window.simularDescansoMotorista('${emp.id}')">
                Simular Descanso
              </button>
            </td>
          </tr>
        `;
      }).join('');
    } catch (err) {
      tbody.innerHTML = `<tr><td colspan="8" class="text-center text-alert">Erro ao conectar com a API: ${err.message}. Verifique se o backend está ativo.</td></tr>`;
    }
  }

  // Atalho para preencher o ID do motorista no simulador
  window.simularDescansoMotorista = (id) => {
    const navDashboard = document.querySelector('.nav-item[data-tab="dashboard"]');
    if (navDashboard) navDashboard.click();
    const valDriverId = document.getElementById('valDriverId');
    if (valDriverId) {
      valDriverId.value = id;
      valDriverId.focus();
    }
  };

  // =========================================================================
  // 7. MOTOR VISUAL DE VALIDAÇÃO DE DESCANSO (Art. 66/67 CLT)
  // =========================================================================
  const formValidateRule = document.getElementById('formValidateRule');
  if (formValidateRule) {
    formValidateRule.addEventListener('submit', async (e) => {
      e.preventDefault();
      const resultBox = document.getElementById('validationResult');
      if (!resultBox) return;

      const driverId = document.getElementById('valDriverId')?.value?.trim();
      const inicio = document.getElementById('valStart')?.value;
      const fim = document.getElementById('valEnd')?.value;

      if (!driverId || !inicio || !fim) {
        showFeedback('Preencha todos os campos do simulador de descanso.', 'error');
        return;
      }

      resultBox.className = 'audit-response hidden mt-4';
      resultBox.textContent = 'Processando auditoria de intervalo interjornada (Art. 66 CLT)...';
      resultBox.classList.remove('hidden');

      try {
        const payload = {
          motorista_id: driverId,
          inicio: new Date(inicio).toISOString(),
          fim: new Date(fim).toISOString()
        };

        const res = await API.validateRest(payload);

        if (res.ok && res.data && res.data.permitido) {
          resultBox.className = 'audit-response valid mt-4';
          resultBox.innerHTML = `
            <strong>✓ CONFORMIDADE CONFIRMADA (Art. 66 CLT):</strong><br>
            O intervalo de descanso respeita o limite mínimo legal consecutivo de 11 horas sem sobreposição com jornadas.
          `;
        } else {
          resultBox.className = 'audit-response invalid mt-4';
          const violacoes = (res.data && res.data.violacoes) || [];
          const detalhes = violacoes.length > 0
            ? violacoes.map(v => `• <strong>${v.codigo}</strong>: ${v.mensagem}`).join('<br>')
            : (res.data?.error?.message || 'Violação do intervalo interjornada mínimo regulamentar (< 11h).');

          resultBox.innerHTML = `
            <strong>⚠️ OPERAÇÃO BLOQUEADA PELO MOTOR DE REGRAS:</strong><br>
            ${detalhes}
          `;
        }
      } catch (err) {
        resultBox.className = 'audit-response invalid mt-4';
        resultBox.textContent = `Falha ao conectar com o motor de validação da API: ${err.message}`;
      }
    });
  }

  // =========================================================================
  // 8. CADASTRO DE PROFISSIONAL (MODAL / POST /drivers)
  // =========================================================================
  const modalEmployee = document.getElementById('modalEmployee');
  const btnOpenModal = document.getElementById('btnOpenEmployeeModal');
  const btnCloseModal = document.getElementById('btnCloseEmployeeModal');
  const btnCancelModal = document.getElementById('btnCancelEmployee');
  const formNewEmployee = document.getElementById('formNewEmployee');

  if (btnOpenModal) btnOpenModal.onclick = () => {
    modalEmployee?.classList.remove('hidden');
    // Preenche com CPF válido de exemplo se vazio
    if (empCpfInput && !empCpfInput.value) {
      empCpfInput.value = '529.982.247-25';
    }
  };
  if (btnCloseModal) btnCloseModal.onclick = () => modalEmployee?.classList.add('hidden');
  if (btnCancelModal) btnCancelModal.onclick = () => modalEmployee?.classList.add('hidden');

  if (formNewEmployee) {
    formNewEmployee.addEventListener('submit', async (e) => {
      e.preventDefault();

      const nome = document.getElementById('empName')?.value?.trim();
      const cpf = document.getElementById('empCpf')?.value?.trim();
      const tipo = document.getElementById('empRole')?.value || 'MOTORISTA';
      const cnhCategoria = document.getElementById('empCnh')?.value || 'E';

      if (!nome) {
        showFeedback('Informe o nome completo do profissional.', 'error');
        return;
      }

      if (!validarCPF(cpf)) {
        showFeedback('CPF inválido segundo a regra de dígitos verificadores.', 'error');
        return;
      }

      const payload = {
        nome: nome,
        cpf: cpf,
        tipo: tipo,
        cnh_categoria: tipo === 'MOTORISTA' ? cnhCategoria : undefined
      };

      try {
        await API.createDriver(payload);
        showFeedback(`Profissional ${nome} cadastrado com sucesso no banco de dados!`, 'success');
        modalEmployee?.classList.add('hidden');
        formNewEmployee.reset();
        loadEmployeesTable();
        loadDashboardMetrics();
      } catch (err) {
        const msg = err.message || (err.violacoes && err.violacoes[0]?.mensagem) || 'Erro ao registrar profissional.';
        showFeedback(`Falha no cadastro: ${msg}`, 'error');
      }
    });
  }

  // =========================================================================
  // 9. CENTRAL DE ALOCAÇÃO E DISPARO OUTBOX (POST /allocations)
  // =========================================================================
  const formAllocation = document.getElementById('formAllocation');
  if (formAllocation) {
    formAllocation.addEventListener('submit', async (e) => {
      e.preventDefault();

      const motoristaId = document.getElementById('allocDriverId')?.value?.trim();
      const veiculoId = document.getElementById('allocVehicleId')?.value?.trim();
      const escalaId = document.getElementById('allocScheduleId')?.value?.trim();
      const viagemId = document.getElementById('allocViagemId')?.value?.trim() || undefined;
      const startInput = document.getElementById('allocStart')?.value;
      const endInput = document.getElementById('allocEnd')?.value;

      if (!motoristaId || !veiculoId || !escalaId) {
        showFeedback('ID do Motorista, ID do Veículo e ID da Escala são obrigatórios.', 'error');
        return;
      }

      const payload = {
        motorista_id: motoristaId,
        veiculo_id: veiculoId,
        escala_id: escalaId,
        viagem_id: viagemId,
        inicio: startInput ? new Date(startInput).toISOString() : undefined,
        fim: endInput ? new Date(endInput).toISOString() : undefined
      };

      try {
        // Pré-validação preventiva
        const preVal = await API.validateAllocation(payload);
        if (preVal.ok && preVal.data && !preVal.data.permitido) {
          const violacoes = preVal.data.violacoes || [];
          const motivos = violacoes.map(v => v.mensagem).join('; ');
          showFeedback(`Alocação Recusada pelo Motor de Regras: ${motivos}`, 'error');
          return;
        }

        // Submissão formal com publicação Outbox
        await API.createAllocation(payload);
        showFeedback('Escala homologada com sucesso! Evento MotoristaEscalado publicado no Outbox.', 'success');
        formAllocation.reset();
        loadDashboardMetrics();
      } catch (err) {
        const violacoes = err.violacoes || [];
        if (violacoes.length > 0) {
          const msg = violacoes.map(v => `${v.codigo}: ${v.mensagem}`).join(' | ');
          showFeedback(`Regra violada: ${msg}`, 'error');
        } else {
          showFeedback(err.message || 'Falha ao consolidar alocação no Outbox.', 'error');
        }
      }
    });
  }

  // =========================================================================
  // 10. PREPARAÇÃO RÁPIDA DE RECURSOS (UC03, VEÍCULO, UC05)
  // =========================================================================
  const availStart = document.getElementById('availStart');
  const availEnd = document.getElementById('availEnd');
  const schedDate = document.getElementById('schedDate');
  if (availStart && availEnd && schedDate) {
    const hoje = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    const ymd = `${hoje.getFullYear()}-${pad(hoje.getMonth() + 1)}-${pad(hoje.getDate())}`;
    if (!schedDate.value) schedDate.value = ymd;
    if (!availStart.value) availStart.value = `${ymd}T00:00`;
    if (!availEnd.value) availEnd.value = `${ymd}T23:59`;
  }

  const formQuickAvailability = document.getElementById('formQuickAvailability');
  if (formQuickAvailability) {
    formQuickAvailability.addEventListener('submit', async (e) => {
      e.preventDefault();
      const driverId = document.getElementById('availDriverId')?.value?.trim();
      const inicio = document.getElementById('availStart')?.value;
      const fim = document.getElementById('availEnd')?.value;
      try {
        await API.addAvailability(driverId, {
          inicio: new Date(inicio).toISOString(),
          fim: new Date(fim).toISOString(),
          disponivel: true
        });
        showFeedback(`Disponibilidade registrada para o motorista #${driverId}!`, 'success');
      } catch (err) {
        showFeedback(err.message || 'Erro ao registrar disponibilidade.', 'error');
      }
    });
  }

  const formQuickVehicle = document.getElementById('formQuickVehicle');
  if (formQuickVehicle) {
    formQuickVehicle.addEventListener('submit', async (e) => {
      e.preventDefault();
      const placa = document.getElementById('vehPlaca')?.value?.trim();
      const cnh_exigida = document.getElementById('vehCnh')?.value || 'C';
      const modelo = document.getElementById('vehModelo')?.value?.trim() || undefined;
      try {
        const v = await API.createVehicle({ placa, cnh_exigida, modelo });
        const allocVeh = document.getElementById('allocVehicleId');
        if (allocVeh && v.id) allocVeh.value = v.id;
        showFeedback(`Veículo ${v.placa} cadastrado com ID #${v.id}!`, 'success');
      } catch (err) {
        showFeedback(err.message || 'Erro ao cadastrar veículo.', 'error');
      }
    });
  }

  const formQuickSchedule = document.getElementById('formQuickSchedule');
  if (formQuickSchedule) {
    formQuickSchedule.addEventListener('submit', async (e) => {
      e.preventDefault();
      const data = document.getElementById('schedDate')?.value;
      const turno_id = document.getElementById('schedTurnoId')?.value?.trim();
      try {
        const esc = await API.createSchedule({ data, turno_id });
        const allocSched = document.getElementById('allocScheduleId');
        const confSched = document.getElementById('conflictScheduleId');
        if (allocSched && esc.id) allocSched.value = esc.id;
        if (confSched && esc.id) confSched.value = esc.id;
        showFeedback(`Escala #${esc.id} criada para ${esc.data}!`, 'success');
      } catch (err) {
        showFeedback(err.message || 'Erro ao criar escala.', 'error');
      }
    });
  }

  // =========================================================================
  // 11. AUDITORIA DE CONFLITOS POR ESCALA (UC09)
  // =========================================================================
  const formSearchConflicts = document.getElementById('formSearchConflicts');
  if (formSearchConflicts) {
    formSearchConflicts.addEventListener('submit', async (e) => {
      e.preventDefault();
      const scheduleId = document.getElementById('conflictScheduleId')?.value?.trim();
      const container = document.getElementById('conflictsList');
      if (!scheduleId || !container) return;

      container.innerHTML = '<p class="text-center">Consultando invariantes da escala...</p>';

      try {
        const res = await API.getScheduleConflicts(scheduleId);
        const conflitos = res.conflitos || [];

        if (conflitos.length === 0) {
          container.innerHTML = `
            <div class="empty-audit-state">
              <div class="empty-icon">✓</div>
              <h4>Nenhum Conflito na Escala #${scheduleId}</h4>
              <p>Todas as alocações vinculadas cumprem as regras de descanso mínimo (Art. 66 CLT) e compatibilidade de habilitação.</p>
            </div>
          `;
        } else {
          container.innerHTML = `
            <div class="conflict-alert-box">
              <h4>⚠️ Foram detectados ${conflitos.length} conflito(s) na Escala #${scheduleId}:</h4>
              <ul class="conflict-list mt-2">
                ${conflitos.map(c => `
                  <li>
                    <strong>Alocação #${c.alocacao_id || '-'}:</strong> [${c.codigo}] ${c.mensagem}
                  </li>
                `).join('')}
              </ul>
            </div>
          `;
        }
      } catch (err) {
        container.innerHTML = `
          <div class="empty-audit-state">
            <div class="empty-icon text-alert">!</div>
            <h4>Falha na Auditoria</h4>
            <p>${err.message}</p>
          </div>
        `;
      }
    });
  }

  // =========================================================================
  // 12. ECOSSISTEMA SIG-LOG (INTEGRAÇÃO COM WMS, TRACK, CUSTOMER E RABBITMQ)
  // =========================================================================
  async function loadIntegrationsPanel() {
    const grid = document.getElementById('squadsStatusGrid');
    const feedEl = document.getElementById('integrationsFeedBody');
    if (!grid || !feedEl) return;

    try {
      const [st, feed] = await Promise.all([
        API.getIntegrationsStatus(),
        API.getIntegrationsFeed()
      ]);

      const pillClass = (status) => {
        if (status === 'online') return 'ok';
        if (status === 'nao_configurado') return 'neutral';
        return 'alert';
      };

      const cards = (st.squads || []).map(s => `
        <div class="kpi-card">
          <div class="kpi-top">
            <span class="kpi-title">${s.squad}</span>
            <span class="kpi-icon">${s.status === 'online' ? '🟢' : (s.status === 'nao_configurado' ? '⚪' : '🔴')}</span>
          </div>
          <div class="kpi-number" style="font-size: 20px; text-transform: uppercase;">${s.status}</div>
          <div class="kpi-status ${pillClass(s.status)}">
            <span>●</span> ${s.url || 'Defina URL no .env / Compose'}
          </div>
        </div>
      `).join('');

      const mqCard = `
        <div class="kpi-card">
          <div class="kpi-top">
            <span class="kpi-title">RabbitMQ (siglog.events)</span>
            <span class="kpi-icon">${st.consumidor_ativo ? '📨' : '⏸️'}</span>
          </div>
          <div class="kpi-number" style="font-size: 20px; text-transform: uppercase;">${st.rabbitmq}</div>
          <div class="kpi-status ${st.consumidor_ativo ? 'ok' : 'neutral'}">
            <span>●</span> Consumidor: ${st.consumidor_ativo ? 'Ativo (people.eventos)' : 'Desativado'}
          </div>
        </div>
      `;

      grid.innerHTML = cards + mqCard;

      const sinistros = feed.sinistros_track || [];
      const alertas = feed.alertas_track || [];
      const pedidos = feed.pedidos_customer || [];
      const eventos = feed.eventos_rabbitmq || [];

      feedEl.innerHTML = `
        <div class="prep-grid">
          <div class="prep-card">
            <h4>🚨 Sinistros & Alertas IoT (siglog-track)</h4>
            <p class="text-muted">Fonte: ${feed.fontes?.['siglog-track'] || '-'}</p>
            <p class="mt-4"><strong>Sinistros:</strong> ${sinistros.length} | <strong>Alertas:</strong> ${alertas.length}</p>
            ${sinistros.slice(0, 3).map(i => `<div class="text-muted">• [${i.tipoSinistro || 'SINISTRO'}] Carga ${i.cargaId || '-'}</div>`).join('')}
          </div>
          <div class="prep-card">
            <h4>📦 Pedidos no Portal (siglog-customer)</h4>
            <p class="text-muted">Fonte: ${feed.fontes?.['siglog-customer'] || '-'}</p>
            <p class="mt-4"><strong>Pedidos listados:</strong> ${pedidos.length}</p>
            ${pedidos.slice(0, 3).map(o => `<div class="text-muted">• Pedido ${o.id || '-'} (${o.status || '-'})</div>`).join('')}
          </div>
          <div class="prep-card">
            <h4>📨 Eventos Consumidos (RabbitMQ)</h4>
            <p class="text-muted">Fila: <code>people.eventos</code></p>
            <p class="mt-4"><strong>Recebidos:</strong> ${eventos.length}</p>
            ${eventos.slice(0, 3).map(e => `<div class="text-muted">• ${e.eventType} (${e.producer})</div>`).join('')}
          </div>
        </div>
      `;
    } catch (err) {
      feedEl.innerHTML = `<p class="text-alert">Erro ao carregar ecossistema: ${err.message}</p>`;
    }
  }

  const btnRefreshIntegrations = document.getElementById('btnRefreshIntegrations');
  if (btnRefreshIntegrations) {
    btnRefreshIntegrations.addEventListener('click', () => {
      loadIntegrationsPanel();
      showFeedback('Status de integração com os Squads atualizado!', 'success');
    });
  }

  // =========================================================================
  // 13. SINCRONIZAÇÃO E BOOTSTRAP GERAL
  // =========================================================================
  const btnSync = document.getElementById('btnSync');
  if (btnSync) {
    btnSync.addEventListener('click', () => {
      bootstrapDashboard();
      showFeedback('Sincronização com o cluster concluída!', 'success');
    });
  }

  function bootstrapDashboard() {
    checkApiHealth();
    loadDashboardMetrics();
    loadEmployeesTable();
  }
});
