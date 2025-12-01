-- Atualizar a função para não modificar transações já pagas
CREATE OR REPLACE FUNCTION public.update_overdue_transactions()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  -- Atualizar apenas transações pendentes que passaram da data de vencimento
  -- NÃO modificar transações que já foram pagas
  UPDATE public.transactions
  SET status = 'atrasado'
  WHERE status = 'pendente'
  AND data_vencimento < CURRENT_DATE;
END;
$function$;