-- =============================================================================
-- ROTTA TECNOLOGIA — MIGRAÇÃO SEGURA v2 (EMPRESAS + TABELA OFICIAL DE CONTRATOS)
-- Execute no SQL Editor do Supabase (100% idempotente, NÃO apaga dados existentes)
-- =============================================================================

-- 1. Atualiza tabela empresas: bairro, cep, inscrição estadual, SLA 48h e CNPJ opcional
ALTER TABLE public.empresas ADD COLUMN IF NOT EXISTS bairro TEXT;
ALTER TABLE public.empresas ADD COLUMN IF NOT EXISTS cep TEXT;
ALTER TABLE public.empresas ADD COLUMN IF NOT EXISTS inscricao_estadual TEXT;
ALTER TABLE public.empresas ALTER COLUMN sla_horas SET DEFAULT 48;
ALTER TABLE public.empresas ALTER COLUMN cnpj_cpf DROP NOT NULL;
ALTER TABLE public.empresas DROP CONSTRAINT IF EXISTS empresas_cnpj_cpf_key;

-- Limpa placeholders legados gravados antes da correção
UPDATE public.empresas SET cnpj_cpf = NULL WHERE cnpj_cpf LIKE 'SEM-DOC-%';
UPDATE public.empresas SET sla_horas = 48 WHERE sla_horas = 4;
UPDATE public.empresas SET contato_responsavel = '' WHERE LOWER(TRIM(contato_responsavel)) = 'responsável';

-- 2. Cria tabela oficial de contratos (fonte jurídica & comercial na nuvem)
CREATE TABLE IF NOT EXISTS public.contratos (
    id TEXT PRIMARY KEY,
    empresa_id TEXT NOT NULL REFERENCES public.empresas(id) ON DELETE CASCADE,
    cliente_nome TEXT NOT NULL,
    numero_contrato TEXT,
    tipo_contrato TEXT DEFAULT 'impressoras',
    identificacao TEXT,
    dia_faturamento INTEGER DEFAULT 1,
    dia_leitura INTEGER,
    dia_vencimento INTEGER,
    prazo_meses INTEGER,
    mes_inicio TEXT,
    mes_termino TEXT,
    data_inicio TEXT,
    data_termino TEXT,
    modelo_franquia TEXT,
    franquia_total INTEGER DEFAULT 0,
    excedente_mono NUMERIC(10, 4),
    excedente_cor NUMERIC(10, 4),
    documento_fechamento TEXT DEFAULT 'fatura',
    pedido_compra TEXT,
    multa_tipo TEXT,
    multa_valor NUMERIC(12, 2),
    sla_horas INTEGER DEFAULT 48,
    indice_reajuste TEXT DEFAULT 'IGPM-FGV',
    status TEXT DEFAULT 'ativo',
    qtd_impressoras INTEGER DEFAULT 0,
    valor_mensal NUMERIC(12, 2) DEFAULT 0.00,
    regras_custo JSONB DEFAULT '[]'::jsonb,
    impressoras JSONB DEFAULT '[]'::jsonb,
    emails_relatorio JSONB DEFAULT '[]'::jsonb,
    historico_alteracoes JSONB DEFAULT '[]'::jsonb,
    editado_manualmente BOOLEAN DEFAULT FALSE,
    origem_dados TEXT DEFAULT 'printwayy',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. Permissões e RLS
GRANT SELECT, INSERT, UPDATE, DELETE ON public.contratos TO anon, authenticated, service_role;
ALTER TABLE public.contratos ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Acesso público contratos" ON public.contratos;
CREATE POLICY "Acesso público contratos" ON public.contratos FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);
