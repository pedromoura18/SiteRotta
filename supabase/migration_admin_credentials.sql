-- =============================================================================
-- ROTTA TECNOLOGIA — TABELA TRANCADA DE CREDENCIAIS MASTER (AUTO-TROCA DE SENHA/PIN)
-- =============================================================================
-- Permite que o administrador (Douglas Rotta) troque sua senha e/ou PIN 2FA
-- a qualquer momento diretamente pelo Painel Master, com hash scrypt no servidor
-- e acesso 100% bloqueado ao navegador (somente service_role via /api/auth).
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.admin_credenciais (
    id TEXT PRIMARY KEY DEFAULT 'master-admin',
    email TEXT NOT NULL,
    name TEXT NOT NULL DEFAULT 'Douglas Rotta',
    password_hash TEXT NOT NULL,
    pin_hash TEXT NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Tranca totalmente a tabela contra acesso direto do navegador (anon / authenticated)
ALTER TABLE public.admin_credenciais ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Acesso público admin_credenciais" ON public.admin_credenciais;
REVOKE ALL ON TABLE public.admin_credenciais FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.admin_credenciais TO service_role;

-- Confirmação (deve listar apenas service_role/postgres, nunca anon)
SELECT grantee, privilege_type
FROM information_schema.role_table_grants
WHERE table_schema = 'public' AND table_name = 'admin_credenciais'
ORDER BY grantee, privilege_type;
