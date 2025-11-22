-- Corrigir políticas RLS para transactions
DROP POLICY IF EXISTS "Usuários podem ver suas próprias transações" ON public.transactions;
DROP POLICY IF EXISTS "Usuários podem inserir suas próprias transações" ON public.transactions;
DROP POLICY IF EXISTS "Usuários podem atualizar suas próprias transações" ON public.transactions;
DROP POLICY IF EXISTS "Usuários podem deletar suas próprias transações" ON public.transactions;

CREATE POLICY "Usuários podem ver suas próprias transações"
  ON public.transactions
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Usuários podem inserir suas próprias transações"
  ON public.transactions
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Usuários podem atualizar suas próprias transações"
  ON public.transactions
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Usuários podem deletar suas próprias transações"
  ON public.transactions
  FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- Corrigir políticas RLS para banks
DROP POLICY IF EXISTS "Usuários podem ver seus próprios bancos" ON public.banks;
DROP POLICY IF EXISTS "Usuários podem inserir seus próprios bancos" ON public.banks;
DROP POLICY IF EXISTS "Usuários podem atualizar seus próprios bancos" ON public.banks;
DROP POLICY IF EXISTS "Usuários podem deletar seus próprios bancos" ON public.banks;

CREATE POLICY "Usuários podem ver seus próprios bancos"
  ON public.banks
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Usuários podem inserir seus próprios bancos"
  ON public.banks
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Usuários podem atualizar seus próprios bancos"
  ON public.banks
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Usuários podem deletar seus próprios bancos"
  ON public.banks
  FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- Corrigir políticas RLS para daily_limits
DROP POLICY IF EXISTS "Usuários podem ver seus próprios limites" ON public.daily_limits;
DROP POLICY IF EXISTS "Usuários podem inserir seus próprios limites" ON public.daily_limits;
DROP POLICY IF EXISTS "Usuários podem atualizar seus próprios limites" ON public.daily_limits;

CREATE POLICY "Usuários podem ver seus próprios limites"
  ON public.daily_limits
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Usuários podem inserir seus próprios limites"
  ON public.daily_limits
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Usuários podem atualizar seus próprios limites"
  ON public.daily_limits
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id);