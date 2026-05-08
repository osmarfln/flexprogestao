import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ArrowUpCircle, ArrowDownCircle, DollarSign, TrendingUp } from "lucide-react";
import { Transaction } from "@/pages/Dashboard";

interface FinancialSummaryProps {
  transactions: Transaction[];
}

export const FinancialSummary = ({ transactions }: FinancialSummaryProps) => {
  const receitas = transactions
    .filter((t) => t.tipo === "receita")
    .reduce((acc, t) => acc + Number(t.valor), 0);

  const despesas = transactions
    .filter((t) => t.tipo === "despesa")
    .reduce((acc, t) => acc + Number(t.valor), 0);

  const saldo = receitas - despesas;
  const margem = receitas > 0 ? ((saldo / receitas) * 100).toFixed(1) : "0.0";

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat("pt-BR", {
      style: "currency",
      currency: "BRL",
    }).format(value);
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
      <Card className="bg-gradient-to-br from-green-500/20 to-green-600/10 backdrop-blur-md border-green-500/30 shadow-lg hover:shadow-green-500/10 transition-all duration-300">
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <CardTitle className="text-sm font-bold text-green-400 uppercase tracking-wider">
            Receitas
          </CardTitle>
          <ArrowUpCircle className="h-5 w-5 text-green-400 animate-pulse" />
        </CardHeader>
        <CardContent>
          <div className="text-3xl font-black text-white drop-shadow-sm">{formatCurrency(receitas)}</div>
        </CardContent>
      </Card>

      <Card className="bg-gradient-to-br from-red-500/20 to-red-600/10 backdrop-blur-md border-red-500/30 shadow-lg hover:shadow-red-500/10 transition-all duration-300">
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <CardTitle className="text-sm font-bold text-red-400 uppercase tracking-wider">
            Despesas
          </CardTitle>
          <ArrowDownCircle className="h-5 w-5 text-red-400 animate-pulse" />
        </CardHeader>
        <CardContent>
          <div className="text-3xl font-black text-white drop-shadow-sm">{formatCurrency(despesas)}</div>
        </CardContent>
      </Card>

      <Card className="bg-gradient-to-br from-blue-500/20 to-blue-600/10 backdrop-blur-md border-blue-500/30 shadow-lg hover:shadow-blue-500/10 transition-all duration-300">
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <CardTitle className="text-sm font-bold text-blue-400 uppercase tracking-wider">
            Saldo
          </CardTitle>
          <DollarSign className="h-5 w-5 text-blue-400 animate-pulse" />
        </CardHeader>
        <CardContent>
          <div className="text-3xl font-black text-white drop-shadow-sm">
            {formatCurrency(saldo)}
          </div>
        </CardContent>
      </Card>

      <Card className="bg-gradient-to-br from-purple-500/20 to-purple-600/10 backdrop-blur-md border-purple-500/30 shadow-lg hover:shadow-purple-500/10 transition-all duration-300">
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <CardTitle className="text-sm font-bold text-purple-400 uppercase tracking-wider">
            Margem
          </CardTitle>
          <TrendingUp className="h-5 w-5 text-purple-400 animate-pulse" />
        </CardHeader>
        <CardContent>
          <div className="text-3xl font-black text-white drop-shadow-sm">{margem}%</div>
        </CardContent>
      </Card>
    </div>
  );
};