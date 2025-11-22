import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Transaction, Bank } from "@/pages/Dashboard";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { CreditCard, Trash2, Eye, Search, X } from "lucide-react";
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
  const [selectedTransaction, setSelectedTransaction] = useState<Transaction | null>(null);
  const [searchTerm, setSearchTerm] = useState("");

  const filterTransactions = (status: string) => {
    let filtered = status === "todos" ? transactions : transactions.filter((t) => t.status === status);
    
    // Aplicar busca se houver termo de pesquisa
    if (searchTerm.trim()) {
      const search = searchTerm.toLowerCase().trim();
      filtered = filtered.filter((t) => {
        // Buscar em descrição
        const matchDescription = t.descricao.toLowerCase().includes(search);
        
        // Buscar em categoria
        const matchCategory = t.categoria.toLowerCase().includes(search);
        
        // Buscar em valor (permitir busca por números parciais)
        const valorString = t.valor.toString();
        const matchValue = valorString.includes(search.replace(/[^\d]/g, ''));
        
        return matchDescription || matchCategory || matchValue;
      });
    }
    
    return filtered;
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

  const getPaymentMethodLabel = (method?: string | null) => {
    const methods: Record<string, string> = {
      "Pix": "PIX",
      "Débito": "Débito",
      "Crédito": "Crédito",
      "Dinheiro": "Dinheiro",
      "Transferência": "Transferência",
    };
    return method ? methods[method] || method : "Não informado";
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
                    <Dialog>
                      <DialogTrigger asChild>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setSelectedTransaction(transaction)}
                          className="gap-2 h-9"
                        >
                          <Eye className="h-4 w-4" />
                          <span className="hidden sm:inline">Detalhes</span>
                        </Button>
                      </DialogTrigger>
                      <DialogContent className="max-w-md max-h-[85vh] overflow-y-auto">
                        <DialogHeader>
                          <DialogTitle>Detalhes</DialogTitle>
                          <DialogDescription>
                            {transaction.tipo === "receita" ? "Receita" : "Despesa"}
                          </DialogDescription>
                        </DialogHeader>
                        {selectedTransaction && (
                          <div className="space-y-3">
                            <div>
                              <label className="text-xs font-medium text-muted-foreground">Descrição</label>
                              <p className="text-sm font-semibold">{selectedTransaction.descricao}</p>
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                              <div>
                                <label className="text-xs font-medium text-muted-foreground">Valor</label>
                                <p className={`text-base font-bold ${
                                  selectedTransaction.tipo === "receita" ? "text-green-600" : "text-red-600"
                                }`}>
                                  {selectedTransaction.tipo === "receita" ? "+" : "-"}
                                  {formatCurrency(Number(selectedTransaction.valor))}
                                </p>
                              </div>
                              <div>
                                <label className="text-xs font-medium text-muted-foreground">Status</label>
                                <div className="mt-1">
                                  {getStatusBadge(selectedTransaction.status)}
                                </div>
                              </div>
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                              <div>
                                <label className="text-xs font-medium text-muted-foreground">Tipo</label>
                                <p className="text-sm capitalize">{selectedTransaction.tipo}</p>
                              </div>
                              <div>
                                <label className="text-xs font-medium text-muted-foreground">Categoria</label>
                                <p className="text-sm">{selectedTransaction.categoria}</p>
                              </div>
                            </div>
                            <div className="border-t pt-3">
                              <h4 className="text-sm font-semibold mb-2">Pagamento</h4>
                              <div className="space-y-2">
                                <div className="grid grid-cols-2 gap-3">
                                  <div>
                                    <label className="text-xs font-medium text-muted-foreground">Vencimento</label>
                                    <p className="text-sm">
                                      {format(new Date(selectedTransaction.data_vencimento), "dd/MM/yyyy", { locale: ptBR })}
                                    </p>
                                  </div>
                                  {selectedTransaction.payment_date && (
                                    <div>
                                      <label className="text-xs font-medium text-muted-foreground">Pagamento</label>
                                      <p className="text-sm text-green-600 font-medium">
                                        {format(new Date(selectedTransaction.payment_date), "dd/MM/yyyy", { locale: ptBR })}
                                      </p>
                                    </div>
                                  )}
                                </div>
                                <div>
                                  <label className="text-xs font-medium text-muted-foreground">Forma</label>
                                  <p className="text-sm">{getPaymentMethodLabel(selectedTransaction.method)}</p>
                                </div>
                                {selectedTransaction.bank_account_id && (
                                  <div>
                                    <label className="text-xs font-medium text-muted-foreground">Banco</label>
                                    <p className="text-sm">{getBankInfo(selectedTransaction.bank_account_id)}</p>
                                  </div>
                                )}
                                {selectedTransaction.agency && (
                                  <div className="grid grid-cols-2 gap-3">
                                    <div>
                                      <label className="text-xs font-medium text-muted-foreground">Agência</label>
                                      <p className="text-sm">{selectedTransaction.agency}</p>
                                    </div>
                                    {selectedTransaction.account_number && (
                                      <div>
                                        <label className="text-xs font-medium text-muted-foreground">Conta</label>
                                        <p className="text-sm">{selectedTransaction.account_number}</p>
                                      </div>
                                    )}
                                  </div>
                                )}
                              </div>
                            </div>
                            <div className="border-t pt-2">
                              <label className="text-xs font-medium text-muted-foreground">Criado em</label>
                              <p className="text-xs">
                                {format(new Date(selectedTransaction.created_at), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR })}
                              </p>
                            </div>
                          </div>
                        )}
                      </DialogContent>
                    </Dialog>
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
        <div className="flex items-center justify-between gap-4">
          <CardTitle className="text-base md:text-lg">Lançamentos</CardTitle>
          <div className="relative flex-1 max-w-xs">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Buscar por descrição, valor ou categoria..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-9 pr-9 h-9"
            />
            {searchTerm && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setSearchTerm("")}
                className="absolute right-1 top-1/2 -translate-y-1/2 h-7 w-7 p-0"
              >
                <X className="h-3 w-3" />
              </Button>
            )}
          </div>
        </div>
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