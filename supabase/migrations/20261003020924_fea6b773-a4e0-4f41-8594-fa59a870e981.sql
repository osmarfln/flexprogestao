ALTER TABLE public.clients ADD COLUMN monthly_fee numeric NOT NULL DEFAULT 0, ADD COLUMN due_day integer NOT NULL DEFAULT 10 CHECK (due_day BETWEEN 1 AND 31), ADD COLUMN active boolean NOT NULL DEFAULT true;
CREATE TABLE public.client_charges (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  client_id uuid NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  reference_month date NOT NULL,
  amount numeric NOT NULL,
  due_date date NOT NULL,
  status text NOT NULL DEFAULT 'pendente',
  paid_at date, method text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (client_id, reference_month)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.client_charges TO authenticated;
GRANT ALL ON public.client_charges TO service_role;
ALTER TABLE public.client_charges ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own charges" ON public.client_charges FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);