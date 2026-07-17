import { Card } from "@/components/ui/card";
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

  const formatCurrency = (value: number) =>
    new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(value);

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
      {/* Receitas */}
      <Card className="bg-slate-900/40 border border-slate-800 p-6 rounded-2xl relative overflow-hidden group hover:border-emerald-500/30 transition-colors">
        <div className="absolute top-0 right-0 w-24 h-24 bg-emerald-500/10 blur-3xl rounded-full" />
        <p className="text-slate-400 text-sm font-medium mb-1 relative">Receitas</p>
        <h3 className="text-2xl md:text-3xl font-bold text-white relative">{formatCurrency(receitas)}</h3>
        <div className="mt-4 flex items-center gap-2 text-emerald-400 text-xs font-bold relative">
          <span className="bg-emerald-400/10 px-2 py-0.5 rounded">Entradas</span>
          <span className="text-slate-500 font-normal">no período</span>
        </div>
      </Card>

      {/* Despesas */}
      <Card className="bg-slate-900/40 border border-slate-800 p-6 rounded-2xl relative overflow-hidden group hover:border-red-500/30 transition-colors">
        <div className="absolute top-0 right-0 w-24 h-24 bg-red-500/10 blur-3xl rounded-full" />
        <p className="text-slate-400 text-sm font-medium mb-1 relative">Despesas</p>
        <h3 className="text-2xl md:text-3xl font-bold text-white relative">{formatCurrency(despesas)}</h3>
        <div className="mt-4 flex items-center gap-2 text-red-400 text-xs font-bold relative">
          <span className="bg-red-400/10 px-2 py-0.5 rounded">Saídas</span>
          <span className="text-slate-500 font-normal">no período</span>
        </div>
      </Card>

      {/* Saldo */}
      <Card className="bg-slate-900/40 border border-slate-800 p-6 rounded-2xl relative overflow-hidden group hover:border-blue-500/30 transition-colors">
        <div className="absolute top-0 right-0 w-24 h-24 bg-blue-500/10 blur-3xl rounded-full" />
        <p className="text-slate-400 text-sm font-medium mb-1 relative">Saldo</p>
        <h3 className="text-2xl md:text-3xl font-bold text-white relative">{formatCurrency(saldo)}</h3>
        <div className="mt-4 flex items-center gap-2 text-blue-400 text-xs font-bold relative">
          <span className="bg-blue-400/10 px-2 py-0.5 rounded">{saldo >= 0 ? "Saudável" : "Negativo"}</span>
          <span className="text-slate-500 font-normal">disponível</span>
        </div>
      </Card>

      {/* Margem */}
      <Card className="bg-gradient-to-br from-blue-600/10 to-emerald-500/10 border border-emerald-500/20 p-6 rounded-2xl relative overflow-hidden">
        <p className="text-slate-400 text-sm font-medium mb-1">Margem</p>
        <h3 className="text-2xl md:text-3xl font-bold text-emerald-400">{margem}%</h3>
        <div className="mt-4 flex items-center gap-2 text-emerald-400 text-xs font-bold">
          <span className="bg-emerald-400/20 px-2 py-0.5 rounded">
            {Number(margem) >= 20 ? "Ideal" : Number(margem) >= 0 ? "Atenção" : "Prejuízo"}
          </span>
          <span className="text-slate-500 font-normal">lucro líquido</span>
        </div>
      </Card>
    </div>
  );
};
