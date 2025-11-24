-- Criar bucket para comprovantes
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'transaction-attachments',
  'transaction-attachments',
  false,
  5242880, -- 5MB limit
  ARRAY['image/jpeg', 'image/png', 'image/jpg', 'image/webp', 'application/pdf']
);

-- Políticas RLS para o bucket de comprovantes
CREATE POLICY "Usuários podem ver seus próprios comprovantes"
ON storage.objects FOR SELECT
USING (
  bucket_id = 'transaction-attachments' AND
  auth.uid()::text = (storage.foldername(name))[1]
);

CREATE POLICY "Usuários podem fazer upload de seus comprovantes"
ON storage.objects FOR INSERT
WITH CHECK (
  bucket_id = 'transaction-attachments' AND
  auth.uid()::text = (storage.foldername(name))[1]
);

CREATE POLICY "Usuários podem atualizar seus próprios comprovantes"
ON storage.objects FOR UPDATE
USING (
  bucket_id = 'transaction-attachments' AND
  auth.uid()::text = (storage.foldername(name))[1]
);

CREATE POLICY "Usuários podem deletar seus próprios comprovantes"
ON storage.objects FOR DELETE
USING (
  bucket_id = 'transaction-attachments' AND
  auth.uid()::text = (storage.foldername(name))[1]
);

-- Adicionar coluna para armazenar o caminho do arquivo anexado
ALTER TABLE public.transactions
ADD COLUMN attachment_path TEXT;