-- =====================================================
-- JORNADALOG SIG 4.1 PEOPLE
-- SEED 002 - DADOS DE DEMONSTRACAO (IDEMPOTENTE)
-- Garante motoristas, certificacoes, disponibilidades,
-- veiculos e escalas prontos para uso imediato.
-- =====================================================

-- 1. CERTIFICACOES OPERACIONAIS ADICIONAIS
INSERT INTO certificacoes (nome, descricao, obrigatoria) VALUES
('MOPP', 'Movimentacao Operacional de Produtos Perigosos', FALSE),
('NR-11', 'Transporte, Movimentacao, Armazenagem e Manuseio de Materiais', FALSE)
ON CONFLICT (nome) DO NOTHING;

-- 2. PROFISSIONAIS DE DEMONSTRACAO (CPFs validos)
INSERT INTO funcionarios (matricula, nome, cargo_id, data_admissao, status, cpf, cnh_categoria)
SELECT 'MAT52998224725', 'Carlos Eduardo de Miranda', c.id, CURRENT_DATE, 'ATIVO', '52998224725', 'E'
FROM cargos c WHERE c.nome = 'Motorista'
ON CONFLICT (cpf) DO NOTHING;

INSERT INTO funcionarios (matricula, nome, cargo_id, data_admissao, status, cpf, cnh_categoria)
SELECT 'MAT11144477735', 'Ana Paula Souza', c.id, CURRENT_DATE, 'ATIVO', '11144477735', 'C'
FROM cargos c WHERE c.nome = 'Motorista'
ON CONFLICT (cpf) DO NOTHING;

INSERT INTO funcionarios (matricula, nome, cargo_id, data_admissao, status, cpf, cnh_categoria)
SELECT 'MAT98765432100', 'Marcos Vinicius Santos', c.id, CURRENT_DATE, 'ATIVO', '98765432100', NULL
FROM cargos c WHERE c.nome = 'Operador'
ON CONFLICT (cpf) DO NOTHING;

-- 3. CERTIFICACOES VALIDAS DOS MOTORISTAS
INSERT INTO funcionario_certificacoes (funcionario_id, certificacao_id, numero_certificado, emitida_em, validade_ate, status)
SELECT f.id, cert.id, 'MOPP-DEMO-01', CURRENT_DATE - INTERVAL '60 days', CURRENT_DATE + INTERVAL '365 days', 'VALIDA'
FROM funcionarios f, certificacoes cert
WHERE f.cpf = '52998224725' AND cert.nome = 'MOPP'
ON CONFLICT (funcionario_id, certificacao_id, numero_certificado) DO NOTHING;

INSERT INTO funcionario_certificacoes (funcionario_id, certificacao_id, numero_certificado, emitida_em, validade_ate, status)
SELECT f.id, cert.id, 'MOPP-DEMO-02', CURRENT_DATE - INTERVAL '30 days', CURRENT_DATE + INTERVAL '365 days', 'VALIDA'
FROM funcionarios f, certificacoes cert
WHERE f.cpf = '11144477735' AND cert.nome = 'MOPP'
ON CONFLICT (funcionario_id, certificacao_id, numero_certificado) DO NOTHING;

INSERT INTO funcionario_certificacoes (funcionario_id, certificacao_id, numero_certificado, emitida_em, validade_ate, status)
SELECT f.id, cert.id, 'NR11-DEMO-03', CURRENT_DATE - INTERVAL '30 days', CURRENT_DATE + INTERVAL '365 days', 'VALIDA'
FROM funcionarios f, certificacoes cert
WHERE f.cpf = '98765432100' AND cert.nome = 'NR-11'
ON CONFLICT (funcionario_id, certificacao_id, numero_certificado) DO NOTHING;

-- 4. DISPONIBILIDADES SEMANAIS (todos os dias da semana, janela ampla de 90 dias)
INSERT INTO disponibilidades (funcionario_id, dia_semana, hora_inicio, hora_fim, vigencia_inicio, vigencia_fim, disponivel)
SELECT f.id, d.dia, TIME '00:00:00', TIME '23:59:59.999999', CURRENT_DATE - 7, CURRENT_DATE + 90, TRUE
FROM funcionarios f
CROSS JOIN (VALUES (0),(1),(2),(3),(4),(5),(6)) AS d(dia)
WHERE f.cpf IN ('52998224725', '11144477735')
  AND NOT EXISTS (
      SELECT 1 FROM disponibilidades disp
      WHERE disp.funcionario_id = f.id AND disp.dia_semana = d.dia
  );

-- 5. VEICULOS DE FROTA (replica local)
INSERT INTO veiculos (placa, modelo, marca, ano, status, cnh_exigida) VALUES
('SIG4105', 'FH 540 6x4', 'Volvo', 2024, 'DISPONIVEL', 'E'),
('LOG2026', 'Atego 2429', 'Mercedes-Benz', 2025, 'DISPONIVEL', 'C')
ON CONFLICT (placa) DO NOTHING;

INSERT INTO veiculo_certificacoes_exigidas (veiculo_id, certificacao_id)
SELECT v.id, cert.id
FROM veiculos v, certificacoes cert
WHERE v.placa = 'SIG4105' AND cert.nome = 'MOPP'
ON CONFLICT DO NOTHING;

-- 6. ESCALAS INICIAIS (hoje e amanha)
INSERT INTO escalas (data_escala, turno_id, setor, status)
SELECT CURRENT_DATE, t.id, 'Operacao Multimodal', 'PUBLICADA'
FROM turnos t
WHERE t.nome = 'Manha'
  AND NOT EXISTS (
      SELECT 1 FROM escalas e WHERE e.data_escala = CURRENT_DATE AND e.turno_id = t.id
  );

INSERT INTO escalas (data_escala, turno_id, setor, status)
SELECT CURRENT_DATE + 1, t.id, 'Operacao Multimodal', 'PUBLICADA'
FROM turnos t
WHERE t.nome = 'Tarde'
  AND NOT EXISTS (
      SELECT 1 FROM escalas e WHERE e.data_escala = CURRENT_DATE + 1 AND e.turno_id = t.id
  );
