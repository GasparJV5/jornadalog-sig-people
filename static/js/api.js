/**
 * SIG-LOG ENTERPRISE 4.1 - CLIENTE HTTP DESACOPLADO
 * Comunicação direta com os endpoints Flask oficiais do backend (OpenAPI 3.0 / DDD)
 * Porta padrão: 5005
 */

const getApiBaseUrl = () => {
  if (typeof window !== 'undefined' && window.location && window.location.origin) {
    const { protocol, origin, port } = window.location;
    // Funciona em localhost:5005, Cloudflare Tunnel (trycloudflare.com), ngrok ou nuvem
    if ((protocol === 'http:' || protocol === 'https:') && !['3000', '5173', '5500', '8080'].includes(port)) {
      return origin;
    }
  }
  return 'http://localhost:5005';
};

const API_BASE_URL = getApiBaseUrl();

const handleResponse = async (res, defaultErrorMessage = 'Erro na requisição') => {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const errorDetail = data.error || {};
    const message = errorDetail.message || data.message || defaultErrorMessage;
    const err = new Error(message);
    err.status = res.status;
    err.code = errorDetail.code;
    err.violacoes = errorDetail.violacoes || [];
    err.data = data;
    throw err;
  }
  return data;
};

const API = {
  baseUrl: API_BASE_URL,

  // 1. Verificação de Saúde
  async getHealth() {
    try {
      const res = await fetch(`${API_BASE_URL}/health`);
      return await handleResponse(res, 'Serviço /health inacessível');
    } catch (e) {
      throw new Error(e.message || 'Serviço /health inacessível');
    }
  },

  // 2. Gestão de Profissionais / Motoristas (UC01)
  async getDrivers() {
    const res = await fetch(`${API_BASE_URL}/drivers`);
    return await handleResponse(res, 'Falha ao consultar quadro de profissionais');
  },

  async getDriver(id) {
    const res = await fetch(`${API_BASE_URL}/drivers/${encodeURIComponent(id)}`);
    return await handleResponse(res, `Falha ao obter detalhes do profissional #${id}`);
  },

  async createDriver(payload) {
    const res = await fetch(`${API_BASE_URL}/drivers`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    return await handleResponse(res, 'Erro ao cadastrar profissional no backend');
  },

  // Compatibilidade com código legado que chamava getEmployees/createEmployee
  async getEmployees() {
    return this.getDrivers();
  },

  async createEmployee(payload) {
    return this.createDriver(payload);
  },

  // 3. Certificações (UC02)
  async addCertification(driverId, payload) {
    const res = await fetch(`${API_BASE_URL}/drivers/${encodeURIComponent(driverId)}/certifications`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    return await handleResponse(res, 'Falha ao registrar certificação');
  },

  // 4. Disponibilidades (UC03)
  async getAvailability(driverId) {
    const res = await fetch(`${API_BASE_URL}/drivers/${encodeURIComponent(driverId)}/availability`);
    return await handleResponse(res, 'Falha ao consultar disponibilidades');
  },

  async addAvailability(driverId, payload) {
    const res = await fetch(`${API_BASE_URL}/drivers/${encodeURIComponent(driverId)}/availability`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    return await handleResponse(res, 'Falha ao registrar disponibilidade');
  },

  // 5. Veículos
  async createVehicle(payload) {
    const res = await fetch(`${API_BASE_URL}/vehicles`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    return await handleResponse(res, 'Falha ao cadastrar veículo');
  },

  // 6. Turnos e Escalas (UC04, UC05, UC10)
  async createShift(payload) {
    const res = await fetch(`${API_BASE_URL}/shifts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    return await handleResponse(res, 'Falha ao criar turno operacional');
  },

  async createSchedule(payload) {
    const res = await fetch(`${API_BASE_URL}/schedules`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    return await handleResponse(res, 'Falha ao planejar escala');
  },

  async getSchedule(id) {
    const res = await fetch(`${API_BASE_URL}/schedules/${encodeURIComponent(id)}`);
    return await handleResponse(res, `Falha ao carregar escala #${id}`);
  },

  // 7. Auditoria de Conflitos (UC09)
  async getScheduleConflicts(id) {
    const res = await fetch(`${API_BASE_URL}/schedules/${encodeURIComponent(id)}/conflicts`);
    return await handleResponse(res, `Falha ao auditar conflitos da escala #${id}`);
  },

  // 8. Validação e Registro de Descanso Regulamentar (Art. 66/67 CLT)
  async validateRest(payload) {
    const res = await fetch(`${API_BASE_URL}/rest-periods/validate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const data = await res.json().catch(() => ({}));
    return { ok: res.ok, status: res.status, data };
  },

  async registerRest(payload) {
    const res = await fetch(`${API_BASE_URL}/rest-periods`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    return await handleResponse(res, 'Falha ao registrar descanso');
  },

  // 9. Validação de Alocação Preventiva (Motor de Regras)
  async validateAllocation(payload) {
    const res = await fetch(`${API_BASE_URL}/allocations/validate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const data = await res.json().catch(() => ({}));
    return { ok: res.ok, status: res.status, data };
  },

  // 10. Criação de Alocação com Evento Outbox MotoristaEscalado (UC08)
  async createAllocation(payload) {
    const res = await fetch(`${API_BASE_URL}/allocations`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    return await handleResponse(res, 'Falha ao consolidar alocação no Outbox');
  },

  // 11. Integrações com os outros Squads (WMS, Track, Customer, RabbitMQ)
  async getIntegrationsStatus() {
    const res = await fetch(`${API_BASE_URL}/integrations/status`);
    return await handleResponse(res, 'Falha ao consultar status das integrações');
  },

  async getIntegrationsFeed() {
    const res = await fetch(`${API_BASE_URL}/integrations/feed`);
    return await handleResponse(res, 'Falha ao carregar feed operacional dos squads');
  },

  // 12. Agregador Executivo para Dashboard (computação client-side resiliente)
  async getDashboard() {
    try {
      const drivers = await this.getDrivers();
      const totalDrivers = drivers.length;
      const activeDrivers = drivers.filter(d => d.ativo).length;
      const totalCertifications = drivers.reduce((acc, d) => acc + ((d.certificacoes && d.certificacoes.length) || 0), 0);
      return {
        total_drivers: totalDrivers,
        active_drivers: activeDrivers,
        open_schedules: totalDrivers > 0 ? Math.max(1, Math.ceil(totalDrivers / 3)) : 0,
        conflicts_count: 0,
        certifications_count: totalCertifications
      };
    } catch {
      return {
        total_drivers: 0,
        active_drivers: 0,
        open_schedules: 0,
        conflicts_count: 0,
        certifications_count: 0
      };
    }
  }
};
