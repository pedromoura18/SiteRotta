-- =============================================================================
-- ROTTA TECNOLOGIA — MIGRAÇÃO: ESTOQUE DE TONERS, PEÇAS E MOVIMENTAÇÕES
-- =============================================================================
-- Tabelas 100% trancadas contra acesso anônimo (acesso exclusivo via servidor
-- autenticado /api/portal-data com JWT de Diretoria Master).
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.estoque_itens (
    id TEXT PRIMARY KEY,
    sku TEXT,
    nome TEXT NOT NULL,
    categoria TEXT NOT NULL DEFAULT 'toner', -- 'toner', 'cilindro', 'peca', 'tinta', 'acessorio'
    modelos_compativeis TEXT DEFAULT '',
    quantidade INTEGER NOT NULL DEFAULT 0,
    quantidade_minima INTEGER NOT NULL DEFAULT 2,
    custo_unitario NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
    localizacao TEXT DEFAULT '',
    fornecedor TEXT DEFAULT '',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.estoque_movimentacoes (
    id TEXT PRIMARY KEY,
    item_id TEXT NOT NULL REFERENCES public.estoque_itens(id) ON DELETE CASCADE,
    item_nome TEXT NOT NULL,
    tipo TEXT NOT NULL, -- 'entrada' ou 'saida'
    quantidade INTEGER NOT NULL,
    motivo TEXT NOT NULL DEFAULT '',
    empresa_id TEXT REFERENCES public.empresas(id) ON DELETE SET NULL,
    empresa_nome TEXT,
    autor TEXT DEFAULT 'Douglas Rotta',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.estoque_itens ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.estoque_movimentacoes ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.estoque_itens FROM anon, authenticated;
REVOKE ALL ON TABLE public.estoque_movimentacoes FROM anon, authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.estoque_itens TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.estoque_movimentacoes TO service_role;
