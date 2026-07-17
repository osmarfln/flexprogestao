
CREATE TABLE public.price_alerts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  asset_symbol text NOT NULL,
  asset_name text NOT NULL,
  asset_type text NOT NULL CHECK (asset_type IN ('index','crypto')),
  threshold_percent numeric(6,2) NOT NULL,
  direction text NOT NULL DEFAULT 'both' CHECK (direction IN ('up','down','both')),
  enabled boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.price_alerts TO authenticated;
GRANT ALL ON public.price_alerts TO service_role;
ALTER TABLE public.price_alerts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own price alerts" ON public.price_alerts FOR ALL
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE TRIGGER trg_price_alerts_updated BEFORE UPDATE ON public.price_alerts
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TABLE public.financial_notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  alert_id uuid REFERENCES public.price_alerts(id) ON DELETE SET NULL,
  asset_symbol text NOT NULL,
  asset_name text NOT NULL,
  asset_type text NOT NULL,
  variation_percent numeric(8,2) NOT NULL,
  threshold_percent numeric(6,2) NOT NULL,
  direction text NOT NULL,
  price numeric,
  message text NOT NULL,
  read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.financial_notifications TO authenticated;
GRANT ALL ON public.financial_notifications TO service_role;
ALTER TABLE public.financial_notifications ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own notifications" ON public.financial_notifications FOR ALL
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE INDEX idx_fin_notif_user_read ON public.financial_notifications(user_id, read, created_at DESC);
CREATE INDEX idx_price_alerts_user ON public.price_alerts(user_id, enabled);
