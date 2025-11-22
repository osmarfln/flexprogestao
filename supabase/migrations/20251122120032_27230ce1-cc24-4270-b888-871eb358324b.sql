-- Create table for Brazilian banks and cooperatives
CREATE TABLE public.brazilian_banks (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  ispb text NOT NULL UNIQUE,
  code text,
  name text NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

-- Enable Row Level Security
ALTER TABLE public.brazilian_banks ENABLE ROW LEVEL SECURITY;

-- Create policy for public read access (anyone can see the banks list)
CREATE POLICY "Banks list is publicly readable"
ON public.brazilian_banks
FOR SELECT
USING (true);

-- Create index for faster searches
CREATE INDEX idx_brazilian_banks_code ON public.brazilian_banks(code);
CREATE INDEX idx_brazilian_banks_name ON public.brazilian_banks(name);