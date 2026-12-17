-- =============================================================================
-- ROTTA TECNOLOGIA - BANCO DE DADOS EM NUVEM (SUPABASE / POSTGRESQL)
-- Arquitetura Segura para Portal do Cliente, Painel Master & PrintWayy Dragon
-- =============================================================================

-- 0. PERMISSÕES BASE DO SCHEMA (ESSENCIAL PARA O SUPABASE / POSTGREST)
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;

-- 1. TABELA DE EMPRESAS / CLIENTES E CONTRATOS
CREATE TABLE IF NOT EXISTS public.empresas (
    id TEXT PRIMARY KEY,
    razao_social TEXT NOT NULL,
    nome_fantasia TEXT,
    cnpj_cpf TEXT,
    numero_contrato TEXT,
    plano TEXT DEFAULT 'Outsourcing Corporativo + Manutenção & Suprimentos',
    contato_responsavel TEXT,
    email TEXT,
    telefone TEXT,
    endereco TEXT,
    bairro TEXT,
    cep TEXT,
    inscricao_estadual TEXT,
    cidade TEXT DEFAULT 'Francisco Beltrão',
    estado TEXT DEFAULT 'PR',
    gerente_conta TEXT DEFAULT 'Douglas Rotta',
    sla_horas INTEGER DEFAULT 48,
    valor_mensal NUMERIC(12, 2) DEFAULT 0.00,
    origem_dados TEXT DEFAULT 'manual', -- 'printwayy' ou 'manual'
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Migrações seguras caso a tabela empresas já existisse antes
ALTER TABLE public.empresas ADD COLUMN IF NOT EXISTS origem_dados TEXT DEFAULT 'manual';
ALTER TABLE public.empresas ADD COLUMN IF NOT EXISTS bairro TEXT;
ALTER TABLE public.empresas ADD COLUMN IF NOT EXISTS cep TEXT;
ALTER TABLE public.empresas ADD COLUMN IF NOT EXISTS inscricao_estadual TEXT;
ALTER TABLE public.empresas ALTER COLUMN sla_horas SET DEFAULT 48;
ALTER TABLE public.empresas ALTER COLUMN cnpj_cpf DROP NOT NULL;
ALTER TABLE public.empresas DROP CONSTRAINT IF EXISTS empresas_cnpj_cpf_key;
-- Limpa placeholders legados SEM-DOC-... gravados anteriormente
UPDATE public.empresas SET cnpj_cpf = NULL WHERE cnpj_cpf LIKE 'SEM-DOC-%';
UPDATE public.empresas SET sla_horas = 48 WHERE sla_horas = 4;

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
    mac_address TEXT,
    status_snmp TEXT DEFAULT 'online', -- 'online', 'offline', 'warning'
    ultima_comunicacao TEXT,
    imagem TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.equipamentos ADD COLUMN IF NOT EXISTS mac_address TEXT;
ALTER TABLE public.equipamentos ADD COLUMN IF NOT EXISTS status_snmp TEXT DEFAULT 'online';
ALTER TABLE public.equipamentos ADD COLUMN IF NOT EXISTS ultima_comunicacao TEXT;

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
    identifier TEXT UNIQUE NOT NULL, -- e-mail ou cnpj/cpf limpo
    name TEXT NOT NULL,
    role TEXT DEFAULT 'client', -- 'client' ou 'admin'
    salt TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    security_pin TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 8. TABELA DE ALERTAS DE TELEMETRIA (PRINTWAYY)
CREATE TABLE IF NOT EXISTS public.alertas_telemetria (
    id TEXT PRIMARY KEY,
    empresa_id TEXT REFERENCES public.empresas(id) ON DELETE CASCADE,
    equipamento_id TEXT REFERENCES public.equipamentos(id) ON DELETE SET NULL,
    titulo TEXT NOT NULL,
    descricao TEXT,
    nivel TEXT DEFAULT 'medium', -- 'low', 'medium', 'high'
    status TEXT DEFAULT 'open', -- 'open', 'closed'
    cliente_nome TEXT,
    modelo_impressora TEXT,
    numero_serie TEXT,
    data_inicio TIMESTAMPTZ,
    data_fim TIMESTAMPTZ,
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 9. TABELA OFICIAL DE CONTRATOS DE LOCAÇÃO (FONTE JURÍDICA & COMERCIAL)
CREATE TABLE IF NOT EXISTS public.contratos (
    id TEXT PRIMARY KEY,
    empresa_id TEXT NOT NULL REFERENCES public.empresas(id) ON DELETE CASCADE,
    cliente_nome TEXT NOT NULL,
    numero_contrato TEXT, -- ex: '006/2026', '013/2026'
    tipo_contrato TEXT DEFAULT 'impressoras', -- 'impressoras', 'equipamentos', 'servicos'
    identificacao TEXT, -- identificação PrintWayy (ex: 'FRANCISCO BELTRAO', 'filial')
    dia_faturamento INTEGER DEFAULT 1,
    dia_leitura INTEGER,
    dia_vencimento INTEGER,
    prazo_meses INTEGER,
    mes_inicio TEXT, -- 'YYYY-MM'
    mes_termino TEXT, -- 'YYYY-MM' ou NULL
    data_inicio TEXT, -- 'YYYY-MM-DD' exata
    data_termino TEXT, -- 'YYYY-MM-DD' exata ou NULL
    modelo_franquia TEXT, -- 'compartilhada' ou 'individual'
    franquia_total INTEGER DEFAULT 0,
    excedente_mono NUMERIC(10, 4),
    excedente_cor NUMERIC(10, 4),
    documento_fechamento TEXT DEFAULT 'fatura', -- 'fatura' ou 'nfse'
    pedido_compra TEXT,
    multa_tipo TEXT, -- 'multiplo', 'aviso_previo', 'valor_fixo', 'decrescente', 'sem_multa'
    multa_valor NUMERIC(12, 2),
    sla_horas INTEGER DEFAULT 48,
    indice_reajuste TEXT DEFAULT 'IGPM-FGV',
    status TEXT DEFAULT 'ativo', -- 'ativo', 'renovado', 'encerrado'
    qtd_impressoras INTEGER DEFAULT 0,
    valor_mensal NUMERIC(12, 2) DEFAULT 0.00,
    regras_custo JSONB DEFAULT '[]'::jsonb,
    impressoras JSONB DEFAULT '[]'::jsonb,
    emails_relatorio JSONB DEFAULT '[]'::jsonb,
    historico_alteracoes JSONB DEFAULT '[]'::jsonb,
    pdf_anexo_url TEXT,
    pdf_anexo_nome TEXT,
    editado_manualmente BOOLEAN DEFAULT FALSE,
    origem_dados TEXT DEFAULT 'printwayy', -- 'printwayy', 'manual', 'imported'
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- =============================================================================
-- PERMISSÕES EXPLÍCITAS (CORRIGE ERRO 42501: permission denied for table)
-- =============================================================================

GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO anon, authenticated, service_role;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO anon, authenticated, service_role;

-- =============================================================================
-- POLÍTICAS DE SEGURANÇA ROW LEVEL SECURITY (RLS)
-- =============================================================================

ALTER TABLE public.empresas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contratos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.equipamentos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chamados ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pedidos_suprimento ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.faturas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.leituras_contadores ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.usuarios_portal ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.alertas_telemetria ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Acesso público empresas" ON public.empresas;
CREATE POLICY "Acesso público empresas" ON public.empresas FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Acesso público contratos" ON public.contratos;
CREATE POLICY "Acesso público contratos" ON public.contratos FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Acesso público equipamentos" ON public.equipamentos;
CREATE POLICY "Acesso público equipamentos" ON public.equipamentos FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Acesso público chamados" ON public.chamados;
CREATE POLICY "Acesso público chamados" ON public.chamados FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Acesso público suprimentos" ON public.pedidos_suprimento;
CREATE POLICY "Acesso público suprimentos" ON public.pedidos_suprimento FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Acesso público faturas" ON public.faturas;
CREATE POLICY "Acesso público faturas" ON public.faturas FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Acesso público leituras" ON public.leituras_contadores;
CREATE POLICY "Acesso público leituras" ON public.leituras_contadores FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

-- Tabela de credenciais trancada: acesso exclusivo via servidor (/api/auth com service_role)
DROP POLICY IF EXISTS "Acesso público usuarios" ON public.usuarios_portal;
REVOKE ALL ON TABLE public.usuarios_portal FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.usuarios_portal TO service_role;

-- 10. TABELA TRANCADA DE CREDENCIAIS MASTER (AUTO-TROCA DE SENHA/PIN DO DIRETOR)
CREATE TABLE IF NOT EXISTS public.admin_credenciais (
    id TEXT PRIMARY KEY DEFAULT 'master-admin',
    email TEXT NOT NULL,
    name TEXT NOT NULL DEFAULT 'Douglas Rotta',
    password_hash TEXT NOT NULL,
    pin_hash TEXT NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW()
);
ALTER TABLE public.admin_credenciais ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.admin_credenciais FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.admin_credenciais TO service_role;

DROP POLICY IF EXISTS "Acesso público alertas" ON public.alertas_telemetria;
CREATE POLICY "Acesso público alertas" ON public.alertas_telemetria FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);
