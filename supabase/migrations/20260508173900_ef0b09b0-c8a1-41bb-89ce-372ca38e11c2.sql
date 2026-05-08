-- Adicionar coluna para URL da logo customizada no perfil
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS custom_logo_url TEXT;

-- Criar bucket para logos de negócios
INSERT INTO storage.buckets (id, name, public) 
VALUES ('business-logos', 'business-logos', true)
ON CONFLICT (id) DO NOTHING;

-- Políticas para o bucket business-logos
CREATE POLICY "Logos de negócios são públicos para visualização" 
ON storage.objects FOR SELECT 
USING (bucket_id = 'business-logos');

CREATE POLICY "Usuários podem carregar suas próprias logos" 
ON storage.objects FOR INSERT 
WITH CHECK (bucket_id = 'business-logos' AND auth.uid()::text = (storage.foldername(name))[1]);

CREATE POLICY "Usuários podem atualizar suas próprias logos" 
ON storage.objects FOR UPDATE 
USING (bucket_id = 'business-logos' AND auth.uid()::text = (storage.foldername(name))[1]);

CREATE POLICY "Usuários podem deletar suas próprias logos" 
ON storage.objects FOR DELETE 
USING (bucket_id = 'business-logos' AND auth.uid()::text = (storage.foldername(name))[1]);