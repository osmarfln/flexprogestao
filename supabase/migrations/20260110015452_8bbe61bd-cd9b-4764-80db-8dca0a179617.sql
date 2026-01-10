-- Add attachment_path column to subscription_renewal_requests table
ALTER TABLE public.subscription_renewal_requests
ADD COLUMN attachment_path TEXT NULL;

-- Create storage bucket for subscription receipts
INSERT INTO storage.buckets (id, name, public) 
VALUES ('subscription-receipts', 'subscription-receipts', false)
ON CONFLICT (id) DO NOTHING;

-- RLS policies for subscription receipts bucket
-- Users can upload their own receipts
CREATE POLICY "Users can upload their own receipts"
ON storage.objects FOR INSERT
WITH CHECK (
  bucket_id = 'subscription-receipts' 
  AND auth.uid()::text = (storage.foldername(name))[1]
);

-- Users can view their own receipts
CREATE POLICY "Users can view their own receipts"
ON storage.objects FOR SELECT
USING (
  bucket_id = 'subscription-receipts' 
  AND auth.uid()::text = (storage.foldername(name))[1]
);

-- Admins can view all receipts
CREATE POLICY "Admins can view all subscription receipts"
ON storage.objects FOR SELECT
USING (
  bucket_id = 'subscription-receipts' 
  AND EXISTS (
    SELECT 1 FROM public.user_roles 
    WHERE user_id = auth.uid() AND role = 'admin'
  )
);

-- Admins can delete receipts
CREATE POLICY "Admins can delete subscription receipts"
ON storage.objects FOR DELETE
USING (
  bucket_id = 'subscription-receipts' 
  AND EXISTS (
    SELECT 1 FROM public.user_roles 
    WHERE user_id = auth.uid() AND role = 'admin'
  )
);