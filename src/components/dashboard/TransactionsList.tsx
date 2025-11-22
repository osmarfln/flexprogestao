import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Transaction, Bank } from "@/pages/Dashboard";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { CreditCard, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface TransactionsListProps {
  transactions: Transaction[];
  banks: Bank[];
  onPayTransaction: (transaction: Transaction) => void;
  onRefresh: () => void;
}

export const TransactionsList = ({
  transactions,
  banks,
  onPayTransaction,
  onRefresh,
}: TransactionsListProps) => {
  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat("pt-BR", {
      style: "currency",
      currency: "BRL",
    }).format(value);
  };

  const getStatusBadge = (status: string) => {
    const variants: Record<string, { variant: "default" | "secondary" | "destructive" | "outline"; label: string }> = {
      pendente: { variant: "outline", label: "Pendente" },
      pago: { variant: "default", label: "Pago" },
      atrasado: { variant: "destructive", label: "Atrasado" },
      receita: { variant: "secondary", label: "Receita" },
    };

    const config = variants[status] || variants.pendente;
    return <Badge variant={config.variant}>{config.label}</Badge>;
  };

  const getBankInfo = (bankId?: string) => {
    if (!bankId) return null;
    const bank = banks.find((b) => b.id === bankId);
    return bank ? `${bank.icon} ${bank.name}` : null;
  };

  const handleDelete = async (id: string) => {
    try {
      const { error } = await supabase.from("transactions").delete().eq("id", id);
      if (error) throw error;
      toast.success("Transação excluída com sucesso!");
      onRefresh();
    } catch (error: any) {
      toast.error("Erro ao excluir transação: " + error.message);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Lançamentos</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {transactions.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              Nenhuma transação encontrada. Comece criando um novo lançamento!
            </div>
          ) : (
            transactions.map((transaction) => (
              <div
                key={transaction.id}
                className="flex items-center justify-between p-4 border border-border rounded-lg hover:bg-muted/50 transition-colors"
              >
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <h3 className="font-semibold text-foreground">{transaction.descricao}</h3>
                    {getStatusBadge(transaction.status)}
                  </div>
                  <div className="text-sm text-muted-foreground space-y-1">
                    <p>Categoria: {transaction.categoria}</p>
                    <p>
                      Vencimento:{" "}
                      {format(new Date(transaction.data_vencimento), "dd/MM/yyyy", {
                        locale: ptBR,
                      })}
                    </p>
                    {getBankInfo(transaction.bank_account_id) && (
                      <p>Banco: {getBankInfo(transaction.bank_account_id)}</p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-4">
                  <div
                    className={`text-lg font-bold ${
                      transaction.tipo === "receita" ? "text-green-600" : "text-red-600"
                    }`}
                  >
                    {transaction.tipo === "receita" ? "+" : "-"}
                    {formatCurrency(Number(transaction.valor))}
                  </div>

                  <div className="flex gap-2">
                    {transaction.status === "pendente" && transaction.tipo === "despesa" && (
                      <Button
                        size="sm"
                        onClick={() => onPayTransaction(transaction)}
                        className="gap-2"
                      >
                        <CreditCard className="h-4 w-4" />
                        Pagar
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => handleDelete(transaction.id)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </CardContent>
    </Card>
  );
};