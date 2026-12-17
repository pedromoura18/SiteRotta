-- =============================================================================
-- ROTTA TECNOLOGIA — MIGRAÇÃO DE SEGURANÇA V1 (ETAPA 1)
-- =============================================================================
-- Objetivo: Trancar a tabela `public.usuarios_portal` contra qualquer leitura
-- ou escrita direta pelo navegador (anon / authenticated).
--
-- A partir de agora, APENAS o servidor backend (/api/auth) usando a chave
-- privada `SUPABASE_SERVICE_ROLE_KEY` consegue ler ou gravar hashes scrypt
-- na tabela `public.usuarios_portal`.
-- =============================================================================

-- 1. Mantém Row Level Security (RLS) ativado na tabela de credenciais
ALTER TABLE public.usuarios_portal ENABLE ROW LEVEL SECURITY;

-- 2. Remove qualquer política pública permissiva antiga
DROP POLICY IF EXISTS "Acesso público usuarios" ON public.usuarios_portal;

-- 3. Revoga todas as permissões diretas para roles de navegador (anon e authenticated)
REVOKE ALL ON TABLE public.usuarios_portal FROM anon, authenticated;

-- 4. Garante acesso exclusivo à role de servidor (service_role)
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.usuarios_portal TO service_role;

-- 5. Confirmação (deve retornar apenas service_role/postgres, nunca anon)
SELECT grantee, privilege_type
FROM information_schema.role_table_grants
WHERE table_schema = 'public' AND table_name = 'usuarios_portal'
ORDER BY grantee, privilege_type;
