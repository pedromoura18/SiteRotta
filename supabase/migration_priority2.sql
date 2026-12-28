-- =============================================================================
-- ROTTA TECNOLOGIA — MIGRAÇÃO PRIORIDADE 2: ORÇAMENTOS E DESPESAS FINANCEIRAS
-- =============================================================================
-- Tabelas 100% trancadas contra acesso anônimo (acesso exclusivo via servidor
-- autenticado /api/portal-data com JWT de Diretoria Master).
-- =============================================================================

-- 1. ORÇAMENTOS / PROPOSTAS COMERCIAIS (LOCAÇÃO OU ASSISTÊNCIA / BALCÃO)
CREATE TABLE IF NOT EXISTS public.orcamentos (
    id TEXT PRIMARY KEY,
    numero TEXT NOT NULL,
    tipo TEXT NOT NULL DEFAULT 'locacao', -- 'locacao' ou 'assistencia'
    status TEXT NOT NULL DEFAULT 'rascunho', -- 'rascunho', 'enviado', 'aprovado', 'recusado', 'convertido'
    empresa_id TEXT REFERENCES public.empresas(id) ON DELETE SET NULL,
    cliente_nome TEXT NOT NULL,
    cliente_documento TEXT DEFAULT '',
    cliente_contato TEXT DEFAULT '',
    cliente_telefone TEXT DEFAULT '',
    cliente_email TEXT DEFAULT '',
    validade_dias INTEGER NOT NULL DEFAULT 15,
    itens JSONB NOT NULL DEFAULT '[]'::jsonb,
    desconto NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
    valor_total NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
    observacoes TEXT DEFAULT '',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. CONTAS A PAGAR / DESPESAS OPERACIONAIS
CREATE TABLE IF NOT EXISTS public.despesas (
    id TEXT PRIMARY KEY,
    descricao TEXT NOT NULL,
    categoria TEXT NOT NULL DEFAULT 'operacional', -- 'suprimentos', 'pecas', 'operacional', 'impostos', 'combustivel', 'equipamentos', 'outros'
    fornecedor TEXT DEFAULT '',
    valor NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
    vencimento TEXT NOT NULL, -- 'YYYY-MM-DD'
    status TEXT NOT NULL DEFAULT 'pendente', -- 'pendente' ou 'pago'
    data_pagamento TEXT,
    empresa_id TEXT REFERENCES public.empresas(id) ON DELETE SET NULL,
    empresa_nome TEXT,
    observacoes TEXT DEFAULT '',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.orcamentos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.despesas ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.orcamentos FROM anon, authenticated;
REVOKE ALL ON TABLE public.despesas FROM anon, authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.orcamentos TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.despesas TO service_role;
