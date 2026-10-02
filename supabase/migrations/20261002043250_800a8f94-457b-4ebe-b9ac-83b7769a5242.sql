CREATE TABLE public.clients (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  name text NOT NULL, phone text, email text, document text, address text, notes text,
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  name text NOT NULL, sku text, price numeric NOT NULL DEFAULT 0,
  stock numeric NOT NULL DEFAULT 0, min_stock numeric NOT NULL DEFAULT 0, unit text NOT NULL DEFAULT 'un',
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.sales (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  client_id uuid REFERENCES public.clients(id) ON DELETE SET NULL,
  sale_date date NOT NULL DEFAULT CURRENT_DATE, total numeric NOT NULL DEFAULT 0, notes text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.sale_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  sale_id uuid NOT NULL REFERENCES public.sales(id) ON DELETE CASCADE,
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE RESTRICT,
  quantity numeric NOT NULL CHECK (quantity > 0), unit_price numeric NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.appointments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  client_id uuid REFERENCES public.clients(id) ON DELETE SET NULL,
  title text NOT NULL, start_at timestamptz NOT NULL, status text NOT NULL DEFAULT 'agendado', notes text,
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.clients, public.products, public.sales, public.sale_items, public.appointments TO authenticated;
GRANT ALL ON public.clients, public.products, public.sales, public.sale_items, public.appointments TO service_role;

ALTER TABLE public.clients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sales ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sale_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.appointments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "own clients" ON public.clients FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "own products" ON public.products FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "own sales" ON public.sales FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "own sale items" ON public.sale_items FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "own appointments" ON public.appointments FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE TRIGGER clients_updated BEFORE UPDATE ON public.clients FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER products_updated BEFORE UPDATE ON public.products FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER appointments_updated BEFORE UPDATE ON public.appointments FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE OR REPLACE FUNCTION public.apply_sale_item_stock()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE p public.products%ROWTYPE;
BEGIN
  IF TG_OP = 'DELETE' THEN
    UPDATE public.products SET stock = stock + OLD.quantity WHERE id = OLD.product_id;
    UPDATE public.sales SET total = total - OLD.quantity * OLD.unit_price WHERE id = OLD.sale_id;
    RETURN OLD;
  END IF;
  SELECT * INTO p FROM public.products WHERE id = NEW.product_id AND user_id = NEW.user_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Produto não encontrado'; END IF;
  IF p.stock < NEW.quantity THEN
    RAISE EXCEPTION 'Estoque insuficiente para %: disponível %', p.name, p.stock;
  END IF;
  UPDATE public.products SET stock = stock - NEW.quantity WHERE id = p.id;
  UPDATE public.sales SET total = total + NEW.quantity * NEW.unit_price WHERE id = NEW.sale_id;
  IF p.stock - NEW.quantity <= p.min_stock THEN
    INSERT INTO public.financial_notifications (user_id, asset_symbol, asset_name, asset_type, variation_percent, threshold_percent, direction, price, message)
    VALUES (NEW.user_id, COALESCE(p.sku, 'ESTOQUE'), p.name, 'estoque', 0, p.min_stock, 'down', p.stock - NEW.quantity,
      'Estoque baixo: ' || p.name || ' está com ' || (p.stock - NEW.quantity) || ' ' || p.unit || ' (mínimo ' || p.min_stock || ')');
  END IF;
  RETURN NEW;
END; $$;

CREATE TRIGGER sale_items_stock AFTER INSERT OR DELETE ON public.sale_items FOR EACH ROW EXECUTE FUNCTION public.apply_sale_item_stock();