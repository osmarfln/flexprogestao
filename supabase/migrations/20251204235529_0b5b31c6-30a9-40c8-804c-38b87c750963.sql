-- Add observation field to transactions
ALTER TABLE public.transactions
ADD COLUMN observacao text DEFAULT NULL;