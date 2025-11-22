import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Transaction, Bank } from "@/pages/Dashboard";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { CreditCard, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useState } from "react";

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
  const [activeTab, setActiveTab] = useState("todos");

  const filterTransactions = (status: string) => {
    if (status === "todos") return transactions;
    return transactions.filter((t) => t.status === status);
  };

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

  const renderTransactions = (filteredTransactions: Transaction[]) => {
    if (filteredTransactions.length === 0) {
      return (
        <div className="text-center py-8 text-muted-foreground">
          Nenhuma transação encontrada nesta categoria.
        </div>
      );
    }

    return filteredTransactions.map((transaction) => (
              <div
                key={transaction.id}
                className="flex flex-col md:flex-row md:items-center md:justify-between p-3 md:p-4 border border-border rounded-lg hover:bg-muted/50 transition-colors gap-3"
              >
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1 flex-wrap">
                    <h3 className="font-semibold text-foreground text-sm md:text-base">{transaction.descricao}</h3>
                    {getStatusBadge(transaction.status)}
                  </div>
                  <div className="text-xs md:text-sm text-muted-foreground space-y-0.5">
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

                <div className="flex items-center justify-between md:justify-end gap-3 md:gap-4">
                  <div
                    className={`text-base md:text-lg font-bold ${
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
                        className="gap-2 h-9"
                      >
                        <CreditCard className="h-4 w-4" />
                        <span className="hidden sm:inline">Pagar</span>
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => handleDelete(transaction.id)}
                      className="h-9 w-9 p-0"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </div>
            ));
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base md:text-lg">Lançamentos</CardTitle>
      </CardHeader>
      <CardContent>
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="grid w-full grid-cols-4 h-auto">
            <TabsTrigger value="todos" className="text-xs md:text-sm">Todos</TabsTrigger>
            <TabsTrigger value="pendente" className="text-xs md:text-sm">Pendentes</TabsTrigger>
            <TabsTrigger value="pago" className="text-xs md:text-sm">Pagas</TabsTrigger>
            <TabsTrigger value="atrasado" className="text-xs md:text-sm">Atrasadas</TabsTrigger>
          </TabsList>
          <TabsContent value="todos" className="space-y-4 mt-4">
            {renderTransactions(filterTransactions("todos"))}
          </TabsContent>
          <TabsContent value="pendente" className="space-y-4 mt-4">
            {renderTransactions(filterTransactions("pendente"))}
          </TabsContent>
          <TabsContent value="pago" className="space-y-4 mt-4">
            {renderTransactions(filterTransactions("pago"))}
          </TabsContent>
          <TabsContent value="atrasado" className="space-y-4 mt-4">
            {renderTransactions(filterTransactions("atrasado"))}
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
};