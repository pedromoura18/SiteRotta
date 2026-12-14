-- =============================================================================
-- ROTTA TECNOLOGIA — MIGRAÇÃO v3: ARMAZENAMENTO DE PDFs ANEXADOS POR CONTRATO
-- Execute 1 vez no SQL Editor do Supabase (100% seguro, não apaga nenhum dado)
-- =============================================================================

-- 1. Adiciona colunas de anexo PDF na tabela public.contratos
ALTER TABLE public.contratos ADD COLUMN IF NOT EXISTS pdf_anexo_url TEXT;
ALTER TABLE public.contratos ADD COLUMN IF NOT EXISTS pdf_anexo_nome TEXT;

-- 2. Cria bucket 'contratos-pdfs' no Supabase Storage para hospedar os PDFs reais
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
    'contratos-pdfs',
    'contratos-pdfs',
    TRUE,
    20971520, -- 20 MB por arquivo
    ARRAY['application/pdf']
)
ON CONFLICT (id) DO UPDATE SET public = TRUE;

-- 3. Políticas de leitura e envio para o bucket 'contratos-pdfs'
DROP POLICY IF EXISTS "Leitura contratos-pdfs" ON storage.objects;
CREATE POLICY "Leitura contratos-pdfs"
    ON storage.objects FOR SELECT
    TO anon, authenticated
    USING (bucket_id = 'contratos-pdfs');

DROP POLICY IF EXISTS "Upload contratos-pdfs" ON storage.objects;
CREATE POLICY "Upload contratos-pdfs"
    ON storage.objects FOR INSERT
    TO anon, authenticated
    WITH CHECK (bucket_id = 'contratos-pdfs');

DROP POLICY IF EXISTS "Atualizar contratos-pdfs" ON storage.objects;
CREATE POLICY "Atualizar contratos-pdfs"
    ON storage.objects FOR UPDATE
    TO anon, authenticated
    USING (bucket_id = 'contratos-pdfs');

DROP POLICY IF EXISTS "Remover contratos-pdfs" ON storage.objects;
CREATE POLICY "Remover contratos-pdfs"
    ON storage.objects FOR DELETE
    TO anon, authenticated
    USING (bucket_id = 'contratos-pdfs');
