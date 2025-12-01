-- Atualizar função para marcar apenas DESPESAS como atrasadas
-- Receitas sempre ficam pendentes até serem pagas (recebidas)
CREATE OR REPLACE FUNCTION public.update_overdue_transactions()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  -- Atualizar apenas DESPESAS pendentes que passaram da data de vencimento
  -- RECEITAS permanecem pendentes até serem recebidas (pagas)
  UPDATE public.transactions
  SET status = 'atrasado'
  WHERE status = 'pendente'
  AND tipo = 'despesa'
  AND data_vencimento < CURRENT_DATE;
END;
$function$;