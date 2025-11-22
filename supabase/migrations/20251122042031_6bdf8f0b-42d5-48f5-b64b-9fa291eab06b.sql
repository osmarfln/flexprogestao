-- ==================================================================
-- ETAPA 1: Remover todas as políticas RESTRICTIVE existentes
-- ==================================================================

-- Remover políticas da tabela transactions
DROP POLICY IF EXISTS "Admins can view all transactions" ON public.transactions;
DROP POLICY IF EXISTS "Usuários podem atualizar suas próprias transações" ON public.transactions;
DROP POLICY IF EXISTS "Usuários podem deletar suas próprias transações" ON public.transactions;
DROP POLICY IF EXISTS "Usuários podem inserir suas próprias transações" ON public.transactions;
DROP POLICY IF EXISTS "Usuários podem ver suas próprias transações" ON public.transactions;

-- Remover políticas da tabela banks
DROP POLICY IF EXISTS "Admins can view all banks" ON public.banks;
DROP POLICY IF EXISTS "Usuários podem atualizar seus próprios bancos" ON public.banks;
DROP POLICY IF EXISTS "Usuários podem deletar seus próprios bancos" ON public.banks;
DROP POLICY IF EXISTS "Usuários podem inserir seus próprios bancos" ON public.banks;
DROP POLICY IF EXISTS "Usuários podem ver seus próprios bancos" ON public.banks;

-- Remover políticas da tabela profiles
DROP POLICY IF EXISTS "Admins can update all profiles" ON public.profiles;
DROP POLICY IF EXISTS "Admins can view all profiles" ON public.profiles;
DROP POLICY IF EXISTS "System can insert profiles" ON public.profiles;
DROP POLICY IF EXISTS "Users can update their own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users can view their own profile" ON public.profiles;

-- Remover políticas da tabela user_roles
DROP POLICY IF EXISTS "Admins can view all roles" ON public.user_roles;
DROP POLICY IF EXISTS "Users can view their own roles" ON public.user_roles;

-- Remover políticas da tabela daily_limits
DROP POLICY IF EXISTS "Admins can view all daily limits" ON public.daily_limits;
DROP POLICY IF EXISTS "Usuários podem atualizar seus próprios limites" ON public.daily_limits;
DROP POLICY IF EXISTS "Usuários podem inserir seus próprios limites" ON public.daily_limits;
DROP POLICY IF EXISTS "Usuários podem ver seus próprios limites" ON public.daily_limits;

-- ==================================================================
-- ETAPA 2: Criar políticas PERMISSIVE (usando OR lógico)
-- ==================================================================

-- Políticas para TRANSACTIONS
CREATE POLICY "allow_select_transactions" ON public.transactions
FOR SELECT
USING (has_role(auth.uid(), 'admin'::app_role) OR auth.uid() = user_id);

CREATE POLICY "allow_insert_transactions" ON public.transactions
FOR INSERT
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "allow_update_transactions" ON public.transactions
FOR UPDATE
USING (auth.uid() = user_id);

CREATE POLICY "allow_delete_transactions" ON public.transactions
FOR DELETE
USING (auth.uid() = user_id);

-- Políticas para BANKS
CREATE POLICY "allow_select_banks" ON public.banks
FOR SELECT
USING (has_role(auth.uid(), 'admin'::app_role) OR auth.uid() = user_id);

CREATE POLICY "allow_insert_banks" ON public.banks
FOR INSERT
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "allow_update_banks" ON public.banks
FOR UPDATE
USING (auth.uid() = user_id);

CREATE POLICY "allow_delete_banks" ON public.banks
FOR DELETE
USING (auth.uid() = user_id);

-- Políticas para PROFILES
CREATE POLICY "allow_select_profiles" ON public.profiles
FOR SELECT
USING (has_role(auth.uid(), 'admin'::app_role) OR auth.uid() = user_id);

CREATE POLICY "allow_insert_profiles" ON public.profiles
FOR INSERT
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "allow_update_profiles" ON public.profiles
FOR UPDATE
USING (has_role(auth.uid(), 'admin'::app_role) OR auth.uid() = user_id);

-- Políticas para USER_ROLES
CREATE POLICY "allow_select_user_roles" ON public.user_roles
FOR SELECT
USING (has_role(auth.uid(), 'admin'::app_role) OR auth.uid() = user_id);

-- Políticas para DAILY_LIMITS
CREATE POLICY "allow_select_daily_limits" ON public.daily_limits
FOR SELECT
USING (has_role(auth.uid(), 'admin'::app_role) OR auth.uid() = user_id);

CREATE POLICY "allow_insert_daily_limits" ON public.daily_limits
FOR INSERT
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "allow_update_daily_limits" ON public.daily_limits
FOR UPDATE
USING (auth.uid() = user_id);

-- ==================================================================
-- ETAPA 3: Criar índices para otimizar performance
-- ==================================================================

CREATE INDEX IF NOT EXISTS idx_transactions_user_id ON public.transactions(user_id);
CREATE INDEX IF NOT EXISTS idx_banks_user_id ON public.banks(user_id);
CREATE INDEX IF NOT EXISTS idx_profiles_user_id ON public.profiles(user_id);
CREATE INDEX IF NOT EXISTS idx_user_roles_user_id ON public.user_roles(user_id);
CREATE INDEX IF NOT EXISTS idx_daily_limits_user_id ON public.daily_limits(user_id);