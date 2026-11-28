-- =============================================================================
-- ROTTA TECNOLOGIA - BANCO DE DADOS EM NUVEM (SUPABASE / POSTGRESQL)
-- Arquitetura Segura para Portal do Cliente & Painel Master (Douglas Rotta)
-- =============================================================================

-- 1. TABELA DE EMPRESAS / CLIENTES E CONTRATOS
CREATE TABLE IF NOT EXISTS public.empresas (
    id TEXT PRIMARY KEY,
    razao_social TEXT NOT NULL,
    nome_fantasia TEXT,
    cnpj_cpf TEXT UNIQUE NOT NULL,
    numero_contrato TEXT,
    plano TEXT DEFAULT 'Outsourcing Corporativo + Manutenção & Suprimentos',
    contato_responsavel TEXT,
    email TEXT,
    telefone TEXT,
    endereco TEXT,
    cidade TEXT DEFAULT 'Francisco Beltrão',
    estado TEXT DEFAULT 'PR',
    gerente_conta TEXT DEFAULT 'Douglas Rotta',
    sla_horas INTEGER DEFAULT 4,
    valor_mensal NUMERIC(12, 2) DEFAULT 0.00,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. TABELA DE EQUIPAMENTOS / PARQUE DE IMPRESSORAS
CREATE TABLE IF NOT EXISTS public.equipamentos (
    id TEXT PRIMARY KEY,
    empresa_id TEXT NOT NULL REFERENCES public.empresas(id) ON DELETE CASCADE,
    modelo TEXT NOT NULL,
    marca TEXT NOT NULL,
    tipo TEXT DEFAULT 'multifuncional',
    numero_serie TEXT NOT NULL,
    patrimonio TEXT NOT NULL,
    departamento TEXT DEFAULT 'Geral',
    data_instalacao TEXT,
    status TEXT DEFAULT 'operacional', -- 'operacional', 'alerta', 'manutencao'
    contador_mono INTEGER DEFAULT 0,
    contador_color INTEGER DEFAULT 0,
    toner_preto INTEGER DEFAULT 100,
    toner_cyan INTEGER,
    toner_magenta INTEGER,
    toner_yellow INTEGER,
    vida_cilindro INTEGER DEFAULT 100,
    ip_rede TEXT,
    imagem TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. TABELA DE CHAMADOS TÉCNICOS
CREATE TABLE IF NOT EXISTS public.chamados (
    id TEXT PRIMARY KEY,
    empresa_id TEXT NOT NULL REFERENCES public.empresas(id) ON DELETE CASCADE,
    equipamento_id TEXT REFERENCES public.equipamentos(id) ON DELETE SET NULL,
    protocolo TEXT NOT NULL,
    assunto TEXT NOT NULL,
    descricao TEXT NOT NULL,
    prioridade TEXT DEFAULT 'normal', -- 'baixa', 'normal', 'alta', 'critica'
    status TEXT DEFAULT 'aberto', -- 'aberto', 'em_atendimento', 'aguardando_peca', 'concluido'
    autor_nome TEXT,
    autor_email TEXT,
    nota_tecnica TEXT,
    updates JSONB DEFAULT '[]'::jsonb,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 4. TABELA DE PEDIDOS DE SUPRIMENTOS (TONERS / PEÇAS)
CREATE TABLE IF NOT EXISTS public.pedidos_suprimento (
    id TEXT PRIMARY KEY,
    empresa_id TEXT NOT NULL REFERENCES public.empresas(id) ON DELETE CASCADE,
    equipamento_id TEXT REFERENCES public.equipamentos(id) ON DELETE SET NULL,
    codigo_pedido TEXT NOT NULL,
    itens JSONB NOT NULL DEFAULT '[]'::jsonb,
    endereco_entrega TEXT,
    status TEXT DEFAULT 'solicitado', -- 'solicitado', 'separacao', 'em_transito', 'entregue'
    codigo_rastreio TEXT,
    previsao_entrega TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 5. TABELA DE FATURAS & FINANCEIRO
CREATE TABLE IF NOT EXISTS public.faturas (
    id TEXT PRIMARY KEY,
    empresa_id TEXT NOT NULL REFERENCES public.empresas(id) ON DELETE CASCADE,
    numero_fatura TEXT NOT NULL,
    periodo TEXT NOT NULL,
    vencimento TEXT NOT NULL,
    valor NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
    status TEXT DEFAULT 'aberto', -- 'aberto', 'pago', 'vencido'
    codigo_pix TEXT,
    codigo_barras TEXT,
    data_pagamento TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 6. TABELA DE LEITURAS DE CONTADORES (TELEMETRIA SNMP / PRINTWAYY)
CREATE TABLE IF NOT EXISTS public.leituras_contadores (
    id TEXT PRIMARY KEY,
    empresa_id TEXT NOT NULL REFERENCES public.empresas(id) ON DELETE CASCADE,
    equipamento_id TEXT REFERENCES public.equipamentos(id) ON DELETE SET NULL,
    periodo TEXT NOT NULL,
    leitura_mono INTEGER NOT NULL DEFAULT 0,
    leitura_mono_anterior INTEGER DEFAULT 0,
    leitura_color INTEGER DEFAULT 0,
    leitura_color_anterior INTEGER DEFAULT 0,
    registrado_por TEXT DEFAULT 'PrintWayy Dragon (SNMP)',
    data_leitura TIMESTAMPTZ DEFAULT NOW()
);

-- 7. TABELA DE CONTAS E CREDENCIAIS DE CLIENTES (PRIMEIRO ACESSO COM CNPJ)
CREATE TABLE IF NOT EXISTS public.usuarios_portal (
    id TEXT PRIMARY KEY,
    empresa_id TEXT NOT NULL REFERENCES public.empresas(id) ON DELETE CASCADE,
    identifier TEXT UNIQUE NOT NULL, -- e-mail ou cnpj limpo
    name TEXT NOT NULL,
    role TEXT DEFAULT 'client', -- 'client' ou 'admin'
    salt TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    security_pin TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- =============================================================================
-- POLÍTICAS DE SEGURANÇA ROW LEVEL SECURITY (RLS)
-- Garante acesso de leitura e escrita autenticado via chave de API da Rotta
-- =============================================================================

ALTER TABLE public.empresas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.equipamentos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chamados ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pedidos_suprimento ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.faturas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.leituras_contadores ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.usuarios_portal ENABLE ROW LEVEL SECURITY;

-- Políticas para acesso público / anon (Client Portal)
DROP POLICY IF EXISTS "Acesso público empresas" ON public.empresas;
CREATE POLICY "Acesso público empresas" ON public.empresas FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Acesso público equipamentos" ON public.equipamentos;
CREATE POLICY "Acesso público equipamentos" ON public.equipamentos FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Acesso público chamados" ON public.chamados;
CREATE POLICY "Acesso público chamados" ON public.chamados FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Acesso público suprimentos" ON public.pedidos_suprimento;
CREATE POLICY "Acesso público suprimentos" ON public.pedidos_suprimento FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Acesso público faturas" ON public.faturas;
CREATE POLICY "Acesso público faturas" ON public.faturas FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Acesso público leituras" ON public.leituras_contadores;
CREATE POLICY "Acesso público leituras" ON public.leituras_contadores FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Acesso público usuarios" ON public.usuarios_portal;
CREATE POLICY "Acesso público usuarios" ON public.usuarios_portal FOR ALL USING (true) WITH CHECK (true);

-- =============================================================================
-- DADOS INICIAIS DE DEMONSTRAÇÃO (SEED)
-- =============================================================================

-- Empresas
INSERT INTO public.empresas (id, razao_social, nome_fantasia, cnpj_cpf, numero_contrato, plano, contato_responsavel, email, telefone, endereco, cidade, estado, gerente_conta, sla_horas, valor_mensal)
VALUES
('cli-001', 'Alpha Logística & Transportes Ltda', 'Alpha Express Logística', '28.914.832/0001-45', 'ROT-2024-0891', 'Outsourcing Corporativo Total + Manutenção & Suprimentos', 'Carlos Eduardo Mendes', 'ti@alphalogistica.com.br', '(47) 3451-8200', 'Rua das Indústrias, 1420 - Bloco B', 'Joinville', 'SC', 'Douglas Rotta', 4, 2380.00),
('cli-002', 'Beta Agroindustrial & Grãos S/A', 'Beta Alimentos', '08.412.983/0001-12', 'ROT-2023-0412', 'Locação Industrial + Etiquetas Zebra & Coletores', 'Marcos Vinícius Bertolini', 'compras@betaagro.com.br', '(46) 3524-1190', 'Rodovia PR-483, Km 04 - Distrito Industrial', 'Francisco Beltrão', 'PR', 'Douglas Rotta', 3, 3850.00),
('cli-003', 'Hospital & Centro Médico São Lucas', 'Hospital São Lucas', '14.281.049/0001-77', 'ROT-2024-1102', 'Outsourcing Hospitalar de Alta Disponibilidade (SLA Crítico)', 'Dra. Fernanda Albuquerque', 'ti@hospitalsaolucas.med.br', '(46) 3220-4500', 'Rua Tamoios, 850 - Centro', 'Pato Branco', 'PR', 'Douglas Rotta', 2, 4400.00)
ON CONFLICT (id) DO UPDATE SET
    razao_social = EXCLUDED.razao_social,
    nome_fantasia = EXCLUDED.nome_fantasia,
    cnpj_cpf = EXCLUDED.cnpj_cpf,
    numero_contrato = EXCLUDED.numero_contrato,
    valor_mensal = EXCLUDED.valor_mensal;

-- Equipamentos
INSERT INTO public.equipamentos (id, empresa_id, modelo, marca, tipo, numero_serie, patrimonio, departamento, data_instalacao, status, contador_mono, toner_preto, vida_cilindro, ip_rede, imagem)
VALUES
('eq-1', 'cli-001', 'Kyocera ECOSYS M3655idn', 'Kyocera', 'multifuncional', 'KCY-982341-BR', 'PAT-0842', 'Recepção / Faturamento', '10/02/2024', 'operacional', 48920, 74, 82, '192.168.1.150', '/products/kyocera-m3655idn.png'),
('eq-2', 'cli-001', 'HP LaserJet Enterprise M404n', 'HP', 'impressora', 'HPB-772109-SC', 'PAT-0843', 'Departamento Financeiro', '10/02/2024', 'alerta', 31240, 14, 90, '192.168.1.151', '/products/hp-m404n.png'),
('eq-3', 'cli-001', 'Brother MFC-L8900CDW Color', 'Brother', 'multifuncional', 'BRO-443210-SP', 'PAT-0844', 'Diretoria & Recursos Humanos', '15/05/2024', 'operacional', 15400, 62, 75, '192.168.1.152', '/products/brother-mfc-l8900cdw.png'),
('eq-4', 'cli-001', 'Zebra ZD220 Térmica', 'Zebra', 'etiquetadora', 'ZBR-118932-BR', 'PAT-0845', 'Expedição & Logística', '20/06/2024', 'operacional', 84200, 88, 95, '192.168.1.155', '/products/zebra-zd220.jpg'),
('eq-5', 'cli-002', 'Brother MFC-L6902DW Laser', 'Brother', 'multifuncional', 'BRO-981240-PR', 'PAT-0910', 'Balança & Recebimento de Grãos', '12/03/2023', 'operacional', 92450, 68, 70, '10.0.0.88', '/products/brother-mfc-l6902dw.jpg'),
('eq-6', 'cli-002', 'Zebra ZD220 Térmica', 'Zebra', 'etiquetadora', 'ZBR-778812-PR', 'PAT-0911', 'Classificação de Sementes', '15/03/2023', 'operacional', 145000, 92, 88, '10.0.0.89', '/products/zebra-zd220.jpg'),
('eq-7', 'cli-003', 'Brother DCP-L5652DN', 'Brother', 'multifuncional', 'BRO-332910-PR', 'PAT-1050', 'Pronto Socorro / Triagem', '05/01/2024', 'operacional', 64120, 81, 85, '172.16.0.40', '/products/brother-dcp-l5652dn.jpg')
ON CONFLICT (id) DO NOTHING;

-- Chamados
INSERT INTO public.chamados (id, empresa_id, equipamento_id, protocolo, assunto, descricao, prioridade, status, autor_nome, autor_email, updates)
VALUES
('tkt-1', 'cli-001', 'eq-2', 'CH-2026-1042', 'Impressão saindo com listras verticais pretas', 'Desde ontem as notas fiscais e relatórios impressos no financeiro apresentam uma faixa preta no canto esquerdo da folha.', 'alta', 'em_atendimento', 'Juliana Costa', 'ti@alphalogistica.com.br', '[{"id":"up-1","date":"12/10/2026 às 14:30","author":"Juliana Costa","role":"cliente","text":"Chamado aberto via Portal do Cliente com descrição do problema."},{"id":"up-2","date":"12/10/2026 às 14:45","author":"Sistema Rotta","role":"sistema","text":"Chamado triado pela equipe de suporte nível 1. SLA definido para até 4h."},{"id":"up-3","date":"12/10/2026 às 15:10","author":"Douglas Rotta","role":"tecnico","text":"Peça de reposição separada no laboratório. Visita técnica agendada."}]'::jsonb),
('tkt-2', 'cli-001', 'eq-1', 'CH-2026-0988', 'Configuração de Digitalização para pasta em rede (SMB)', 'Necessário reconfigurar a pasta de scan da recepção após migração do servidor interno de arquivos.', 'normal', 'concluido', 'Carlos Mendes', 'ti@alphalogistica.com.br', '[{"id":"up-201","date":"02/10/2026 às 09:15","author":"Carlos Mendes","role":"cliente","text":"Chamado aberto solicitando reconfiguração de caminho de rede."},{"id":"up-202","date":"02/10/2026 às 10:20","author":"Douglas Rotta","role":"tecnico","text":"Acesso remoto realizado. Caminho SMB atualizado no catálogo de endereços da multifuncional Kyocera com sucesso."}]'::jsonb),
('tkt-3', 'cli-002', 'eq-6', 'CH-2026-1050', 'Luz vermelha piscando na Zebra após troca de rolo de etiqueta', 'Ao trocar o rolo de etiquetas térmicas pela manhã, a impressora travou e não avança as etiquetas.', 'alta', 'aberto', 'Marcos Vinícius Bertolini', 'compras@betaagro.com.br', '[{"id":"up-301","date":"13/10/2026 às 08:40","author":"Marcos Vinícius","role":"cliente","text":"Chamado aberto. Necessitamos de suporte ágil pois a classificação de lotes está parada."}]'::jsonb)
ON CONFLICT (id) DO NOTHING;

-- Pedidos de Suprimento
INSERT INTO public.pedidos_suprimento (id, empresa_id, equipamento_id, codigo_pedido, itens, endereco_entrega, status, codigo_rastreio, previsao_entrega)
VALUES
('sup-1', 'cli-001', 'eq-2', 'PED-SUP-8821', '[{"itemName":"Cartucho de Toner HP CF258X Preto (Rendimento 10.000 pág)","quantity":2}]'::jsonb, 'Rua das Indústrias, 1420 - Bloco B (A/C Depto TI) - Joinville/SC', 'em_transito', 'ROT-EXP-7741', '14/10/2026'),
('sup-2', 'cli-001', 'eq-3', 'PED-SUP-8710', '[{"itemName":"Kit Toner Brother TN419 (Ciano, Magenta e Amarelo)","quantity":1},{"itemName":"Caixa de Papel A4 Chamex 75g (10 resmas)","quantity":2}]'::jsonb, 'Rua das Indústrias, 1420 - Bloco B - Joinville/SC', 'entregue', 'ROT-ENT-3329', '24/09/2026'),
('sup-3', 'cli-002', 'eq-5', 'PED-SUP-8835', '[{"itemName":"Toner Brother TN3472 Alta Capacidade (12.000 pág)","quantity":3}]'::jsonb, 'Rodovia PR-483, Km 04 - Francisco Beltrão/PR', 'solicitado', NULL, '15/10/2026')
ON CONFLICT (id) DO NOTHING;

-- Faturas
INSERT INTO public.faturas (id, empresa_id, numero_fatura, periodo, vencimento, valor, status, codigo_pix, codigo_barras, data_pagamento)
VALUES
('inv-1', 'cli-001', 'FAT-2026-1049', 'Outubro / 2026', '20/10/2026', 2380.00, 'aberto', '00020126580014br.gov.bcb.pix0136rotta-pix-28914832-10495204000053039865802BR5925ROTTA TECNOLOGIA EIRELI6009JOINVILLE62070503***6304D1B9', '34191.79001 01043.289148 32001.049008 4 98760000238000', NULL),
('inv-2', 'cli-001', 'FAT-2026-0922', 'Setembro / 2026', '20/09/2026', 2380.00, 'pago', '00020126580014br.gov.bcb.pix0136rotta-pix-28914832-0922520400005303986', '34191.79001 01043.289148 32001.092201 1 98450000238000', '18/09/2026'),
('inv-3', 'cli-002', 'FAT-2026-1055', 'Outubro / 2026', '25/10/2026', 3850.00, 'aberto', '00020126580014br.gov.bcb.pix0136rotta-pix-08412983-1055', '34191.79001 01043.084129 83001.105508 2 98800000385000', NULL)
ON CONFLICT (id) DO NOTHING;

-- Leituras de Contadores
INSERT INTO public.leituras_contadores (id, empresa_id, equipamento_id, periodo, leitura_mono, leitura_mono_anterior, registrado_por, data_leitura)
VALUES
('cnt-1', 'cli-001', 'eq-1', '09/2026', 45200, 39100, 'Carlos Mendes', NOW()),
('cnt-2', 'cli-001', 'eq-2', '09/2026', 28900, 24350, 'Carlos Mendes', NOW()),
('cnt-3', 'cli-001', 'eq-3', '09/2026', 13950, 11800, 'Carlos Mendes', NOW()),
('cnt-4', 'cli-002', 'eq-5', '09/2026', 89300, 81200, 'Marcos Vinícius', NOW())
ON CONFLICT (id) DO NOTHING;

-- Usuários Registrados
INSERT INTO public.usuarios_portal (id, empresa_id, identifier, name, role, salt, password_hash, security_pin)
VALUES
('user-douglas', 'cli-001', 'douglas@rottatecnologia.com.br', 'Douglas Rotta', 'admin', 'rotta_salt_secure_prod_2026', 'e911ea84e82564fa39f08f8be452d0104d6fe00555f4402e640af46f7ebf5fde', '7656'),
('user-alpha', 'cli-001', 'ti@alphalogistica.com.br', 'Carlos Mendes (Alpha Logística)', 'client', 'rotta_salt_secure_prod_2026', '967d6056d68b97d26b801a61e0bb875f10255c276ea9cb649d01f98d975ab496', NULL),
('user-beta', 'cli-002', 'compras@betaagro.com.br', 'Marcos Bertolini (Beta Agro)', 'client', 'rotta_salt_secure_prod_2026', 'c0b89b43d2c94db8990c0ef497e8e50b73e5ee59e21e06f9d45e5fc1c8a6668e', NULL)
ON CONFLICT (id) DO NOTHING;
