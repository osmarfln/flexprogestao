import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Transaction } from "@/pages/Dashboard";
import { format, startOfMonth, endOfMonth, startOfDay, endOfDay, isWithinInterval } from "date-fns";
import { ptBR } from "date-fns/locale";
import { Calendar, TrendingUp, TrendingDown } from "lucide-react";

interface ReportsProps {
  transactions: Transaction[];
}

export const Reports = ({ transactions }: ReportsProps) => {
  const now = new Date();
  const monthStart = startOfMonth(now);
  const monthEnd = endOfMonth(now);
  const dayStart = startOfDay(now);
  const dayEnd = endOfDay(now);

  // Relatório Mensal
  const monthlyTransactions = transactions.filter((t) => {
    const transactionDate = new Date(t.data_vencimento);
    return isWithinInterval(transactionDate, { start: monthStart, end: monthEnd });
  });

  const monthlyReceitas = monthlyTransactions
    .filter((t) => t.tipo === "receita")
    .reduce((acc, t) => acc + Number(t.valor), 0);

  const monthlyDespesas = monthlyTransactions
    .filter((t) => t.tipo === "despesa")
    .reduce((acc, t) => acc + Number(t.valor), 0);

  const monthlySaldo = monthlyReceitas - monthlyDespesas;

  // Relatório Diário
  const dailyTransactions = transactions.filter((t) => {
    const transactionDate = new Date(t.data_vencimento);
    return isWithinInterval(transactionDate, { start: dayStart, end: dayEnd });
  });

  const dailyReceitas = dailyTransactions
    .filter((t) => t.tipo === "receita")
    .reduce((acc, t) => acc + Number(t.valor), 0);

  const dailyDespesas = dailyTransactions
    .filter((t) => t.tipo === "despesa")
    .reduce((acc, t) => acc + Number(t.valor), 0);

  const dailySaldo = dailyReceitas - dailyDespesas;

  // Transações pendentes do mês
  const monthlyPending = monthlyTransactions.filter((t) => t.status === "pendente");
  const monthlyOverdue = monthlyTransactions.filter((t) => t.status === "atrasado");
  const monthlyPaid = monthlyTransactions.filter((t) => t.status === "pago");

  // Despesas por categoria no mês
  const categoryExpenses = monthlyTransactions
    .filter((t) => t.tipo === "despesa")
    .reduce((acc, t) => {
      const categoria = t.categoria;
      const valor = Number(t.valor);
      acc[categoria] = (acc[categoria] || 0) + valor;
      return acc;
    }, {} as Record<string, number>);

  const topCategories = Object.entries(categoryExpenses)
    .sort(([, a], [, b]) => b - a)
    .slice(0, 5);

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat("pt-BR", {
      style: "currency",
      currency: "BRL",
    }).format(value);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {/* Relatório Mensal */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Calendar className="w-5 h-5" />
            Relatório Mensal - {format(now, "MMMM yyyy", { locale: ptBR })}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <TrendingUp className="w-4 h-4 text-green-500" />
                Receitas
              </div>
              <p className="text-2xl font-bold text-green-600">
                {formatCurrency(monthlyReceitas)}
              </p>
            </div>
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <TrendingDown className="w-4 h-4 text-red-500" />
                Despesas
              </div>
              <p className="text-2xl font-bold text-red-600">
                {formatCurrency(monthlyDespesas)}
              </p>
            </div>
          </div>

          <div className="pt-4 border-t">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium">Saldo do Mês</span>
              <span
                className={`text-xl font-bold ${
                  monthlySaldo >= 0 ? "text-green-600" : "text-red-600"
                }`}
              >
                {formatCurrency(monthlySaldo)}
              </span>
            </div>
          </div>

          <div className="space-y-3 pt-4 border-t">
            <h4 className="font-semibold text-sm">Status das Transações</h4>
            <div className="grid grid-cols-3 gap-2">
              <div className="text-center p-2 bg-muted rounded-lg">
                <div className="text-2xl font-bold">{monthlyPaid.length}</div>
                <div className="text-xs text-muted-foreground">Pagas</div>
              </div>
              <div className="text-center p-2 bg-muted rounded-lg">
                <div className="text-2xl font-bold">{monthlyPending.length}</div>
                <div className="text-xs text-muted-foreground">Pendentes</div>
              </div>
              <div className="text-center p-2 bg-muted rounded-lg">
                <div className="text-2xl font-bold">{monthlyOverdue.length}</div>
                <div className="text-xs text-muted-foreground">Atrasadas</div>
              </div>
            </div>
          </div>

          {topCategories.length > 0 && (
            <div className="space-y-3 pt-4 border-t">
              <h4 className="font-semibold text-sm">Top 5 Categorias de Despesas</h4>
              <div className="space-y-2">
                {topCategories.map(([categoria, valor]) => (
                  <div key={categoria} className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">{categoria}</span>
                    <span className="font-semibold">{formatCurrency(valor)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Relatório Diário */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Calendar className="w-5 h-5" />
            Relatório Diário - {format(now, "dd 'de' MMMM", { locale: ptBR })}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <TrendingUp className="w-4 h-4 text-green-500" />
                Receitas
              </div>
              <p className="text-2xl font-bold text-green-600">
                {formatCurrency(dailyReceitas)}
              </p>
            </div>
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <TrendingDown className="w-4 h-4 text-red-500" />
                Despesas
              </div>
              <p className="text-2xl font-bold text-red-600">
                {formatCurrency(dailyDespesas)}
              </p>
            </div>
          </div>

          <div className="pt-4 border-t">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium">Saldo do Dia</span>
              <span
                className={`text-xl font-bold ${
                  dailySaldo >= 0 ? "text-green-600" : "text-red-600"
                }`}
              >
                {formatCurrency(dailySaldo)}
              </span>
            </div>
          </div>

          <div className="space-y-3 pt-4 border-t">
            <h4 className="font-semibold text-sm">
              Transações de Hoje ({dailyTransactions.length})
            </h4>
            {dailyTransactions.length > 0 ? (
              <div className="space-y-2 max-h-[300px] overflow-y-auto">
                {dailyTransactions.map((transaction) => (
                  <div
                    key={transaction.id}
                    className="flex items-center justify-between p-3 border border-border rounded-lg"
                  >
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-sm">
                          {transaction.descricao}
                        </span>
                        {transaction.tipo === "receita" ? (
                          <Badge variant="default" className="text-xs">
                            Receita
                          </Badge>
                        ) : (
                          <Badge variant="destructive" className="text-xs">
                            Despesa
                          </Badge>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground mt-1">
                        {transaction.categoria}
                      </p>
                    </div>
                    <div
                      className={`text-sm font-semibold ${
                        transaction.tipo === "receita"
                          ? "text-green-600"
                          : "text-red-600"
                      }`}
                    >
                      {transaction.tipo === "receita" ? "+" : "-"}
                      {formatCurrency(Number(transaction.valor))}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8 text-muted-foreground text-sm">
                Nenhuma transação registrada para hoje
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
};
