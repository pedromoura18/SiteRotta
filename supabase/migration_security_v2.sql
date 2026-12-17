-- =============================================================================
-- ROTTA TECNOLOGIA — MIGRAÇÃO DE SEGURANÇA V2 (ETAPA 2: BLINDAGEM TOTAL DO BANCO)
-- =============================================================================
-- Objetivo:
-- 1. Trancar TODAS as tabelas de negócio (empresas, contratos, equipamentos,
--    chamados, pedidos_suprimento, faturas, leituras_contadores, alertas_telemetria,
--    usuarios_portal e admin_credenciais) contra qualquer acesso direto pelo navegador.
-- 2. Tornar o bucket de Storage `contratos-pdfs` 100% PRIVADO (public = false)
--    e remover todas as políticas públicas de leitura/upload/exclusão.
--
-- A partir de agora, APENAS o backend autenticado (/api/auth, /api/portal-data
-- e /api/cron-sync-printwayy) usando `service_role` e validando JWT HS256
-- acessa o banco e gera links temporários (5 min) para os PDFs de contratos.
-- =============================================================================

-- 1. Remove TODAS as políticas públicas antigas das tabelas
DROP POLICY IF EXISTS "Acesso público empresas" ON public.empresas;
DROP POLICY IF EXISTS "Acesso público contratos" ON public.contratos;
DROP POLICY IF EXISTS "Acesso público equipamentos" ON public.equipamentos;
DROP POLICY IF EXISTS "Acesso público chamados" ON public.chamados;
DROP POLICY IF EXISTS "Acesso público suprimentos" ON public.pedidos_suprimento;
DROP POLICY IF EXISTS "Acesso público faturas" ON public.faturas;
DROP POLICY IF EXISTS "Acesso público leituras" ON public.leituras_contadores;
DROP POLICY IF EXISTS "Acesso público usuarios" ON public.usuarios_portal;
DROP POLICY IF EXISTS "Acesso público alertas" ON public.alertas_telemetria;
DROP POLICY IF EXISTS "Acesso público admin_credenciais" ON public.admin_credenciais;

-- 2. Garante RLS ativado em 100% das tabelas
ALTER TABLE public.empresas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contratos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.equipamentos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chamados ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pedidos_suprimento ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.faturas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.leituras_contadores ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.alertas_telemetria ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.usuarios_portal ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_credenciais ENABLE ROW LEVEL SECURITY;

-- 3. Revoga TODOS os privilégios diretos de navegador (anon e authenticated)
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon, authenticated;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON SEQUENCES FROM anon, authenticated;

-- 4. Garante acesso completo exclusivo à role do servidor (service_role)
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO service_role;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO service_role;

-- 5. Tranca o bucket `contratos-pdfs` como PRIVADO e remove políticas anônimas do Storage
UPDATE storage.buckets
SET public = FALSE
WHERE id = 'contratos-pdfs';

DROP POLICY IF EXISTS "Leitura contratos-pdfs" ON storage.objects;
DROP POLICY IF EXISTS "Upload contratos-pdfs" ON storage.objects;
DROP POLICY IF EXISTS "Atualizar contratos-pdfs" ON storage.objects;
DROP POLICY IF EXISTS "Remover contratos-pdfs" ON storage.objects;

-- 6. Auditoria imediata: deve retornar ZERO linhas para `anon` ou `authenticated`
SELECT table_name, grantee, privilege_type
FROM information_schema.role_table_grants
WHERE table_schema = 'public'
  AND grantee IN ('anon', 'authenticated')
ORDER BY table_name, grantee;

SELECT id AS bucket_id, public AS is_public
FROM storage.buckets
WHERE id = 'contratos-pdfs';
