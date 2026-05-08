import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Transaction } from "@/pages/Dashboard";
import {
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
  Legend,
  Tooltip,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
} from "recharts";

interface ChartsProps {
  transactions: Transaction[];
}

const COLORS = [
  "hsl(var(--chart-1))",
  "hsl(var(--chart-2))",
  "hsl(var(--chart-3))",
  "hsl(var(--chart-4))",
  "hsl(var(--chart-5))",
];

// Helper para converter string de data para Date local (evita problemas de fuso horário)
const parseLocalDate = (dateString: string): Date => {
  const [year, month, day] = dateString.split('-').map(Number);
  return new Date(year, month - 1, day);
};

export const Charts = ({ transactions }: ChartsProps) => {
  // Dados para gráfico de pizza - Despesas por categoria
  const expensesByCategory = transactions
    .filter((t) => t.tipo === "despesa")
    .reduce((acc, transaction) => {
      const categoria = transaction.categoria;
      const valor = Number(transaction.valor);
      
      const existing = acc.find((item) => item.name === categoria);
      if (existing) {
        existing.value += valor;
      } else {
        acc.push({ name: categoria, value: valor });
      }
      return acc;
    }, [] as { name: string; value: number }[]);

  // Top 5 categorias de receitas
  const incomeByCategory = transactions
    .filter((t) => t.tipo === "receita")
    .reduce((acc, transaction) => {
      const categoria = transaction.categoria;
      const valor = Number(transaction.valor);
      
      const existing = acc.find((item) => item.name === categoria);
      if (existing) {
        existing.value += valor;
      } else {
        acc.push({ name: categoria, value: valor });
      }
      return acc;
    }, [] as { name: string; value: number }[])
    .sort((a, b) => b.value - a.value)
    .slice(0, 5);

  const totalIncome = incomeByCategory.reduce((acc, item) => acc + item.value, 0);

  // Dados para gráfico de barras - Receitas vs Despesas por mês
  const monthlyData = transactions.reduce((acc, transaction) => {
    const date = parseLocalDate(transaction.data_vencimento);
    const monthYear = `${date.getMonth() + 1}/${date.getFullYear()}`;
    const valor = Number(transaction.valor);

    const existing = acc.find((item) => item.month === monthYear);
    if (existing) {
      if (transaction.tipo === "receita") {
        existing.receitas += valor;
      } else {
        existing.despesas += valor;
      }
    } else {
      acc.push({
        month: monthYear,
        receitas: transaction.tipo === "receita" ? valor : 0,
        despesas: transaction.tipo === "despesa" ? valor : 0,
      });
    }
    return acc;
  }, [] as { month: string; receitas: number; despesas: number }[]);

  // Ordenar por data
  monthlyData.sort((a, b) => {
    const [monthA, yearA] = a.month.split("/").map(Number);
    const [monthB, yearB] = b.month.split("/").map(Number);
    return yearA !== yearB ? yearA - yearB : monthA - monthB;
  });

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat("pt-BR", {
      style: "currency",
      currency: "BRL",
      minimumFractionDigits: 0,
    }).format(value);
  };

  const formatMonth = (month: string) => {
    const [m, y] = month.split("/");
    const monthNames = [
      "Jan", "Fev", "Mar", "Abr", "Mai", "Jun",
      "Jul", "Ago", "Set", "Out", "Nov", "Dez"
    ];
    return `${monthNames[Number(m) - 1]}/${y.slice(2)}`;
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 md:gap-6">
      {/* Gráfico de Pizza - Despesas por Categoria */}
      <Card className="bg-card/40 border-border/50 shadow-xl overflow-hidden backdrop-blur-sm">
        <CardHeader className="border-b border-border/30 bg-muted/20">
          <CardTitle className="text-base md:text-lg font-bold flex items-center gap-2">
            <span className="w-2 h-2 bg-primary rounded-full animate-pulse" />
            Despesas por Categoria
          </CardTitle>
        </CardHeader>
        <CardContent className="p-6">
          {expensesByCategory.length > 0 ? (
            <div className="flex flex-col md:flex-row items-center gap-8">
              <div className="w-full md:w-1/2">
                <ResponsiveContainer width="100%" height={280}>
                  <PieChart>
                    <Pie
                      data={expensesByCategory}
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={90}
                      paddingAngle={5}
                      dataKey="value"
                    >
                      {expensesByCategory.map((entry, index) => (
                        <Cell
                          key={`cell-${index}`}
                          fill={COLORS[index % COLORS.length]}
                          className="hover:opacity-80 transition-opacity stroke-background stroke-2"
                        />
                      ))}
                    </Pie>
                    <Tooltip 
                      contentStyle={{ backgroundColor: 'hsl(var(--card))', borderRadius: '12px', border: '1px solid hsl(var(--border))' }}
                      itemStyle={{ color: 'hsl(var(--foreground))' }}
                      formatter={(value) => formatCurrency(Number(value))} 
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="w-full md:w-1/2 space-y-3">
                {expensesByCategory.sort((a, b) => b.value - a.value).map((entry, index) => {
                  const total = expensesByCategory.reduce((acc, curr) => acc + curr.value, 0);
                  const percent = ((entry.value / total) * 100).toFixed(1);
                  return (
                    <div key={entry.name} className="group">
                      <div className="flex justify-between items-center mb-1">
                        <div className="flex items-center gap-2">
                          <div className="w-3 h-3 rounded-full" style={{ backgroundColor: COLORS[index % COLORS.length] }} />
                          <span className="text-xs font-bold text-foreground/90 group-hover:text-primary transition-colors">{entry.name}</span>
                        </div>
                        <span className="text-[10px] font-black bg-muted px-2 py-0.5 rounded-full">{percent}%</span>
                      </div>
                      <div className="h-1.5 bg-muted/50 rounded-full overflow-hidden">
                        <div 
                          className="h-full rounded-full transition-all duration-1000" 
                          style={{ width: `${percent}%`, backgroundColor: COLORS[index % COLORS.length] }} 
                        />
                      </div>
                      <div className="text-[10px] text-muted-foreground mt-1 text-right font-medium">
                        {formatCurrency(entry.value)}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="h-[280px] flex items-center justify-center text-muted-foreground text-sm font-medium italic">
              Nenhuma despesa registrada para análise
            </div>
          )}
        </CardContent>
        <div className="bg-muted/10 p-3 border-t border-border/30">
          <p className="text-[10px] text-center text-muted-foreground font-medium uppercase tracking-widest">Visão Detalhada de Gastos</p>
        </div>
      </Card>

      {/* Top 5 Categorias de Receitas */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base md:text-lg">Top 5 Categorias de Receitas</CardTitle>
        </CardHeader>
        <CardContent>
          {incomeByCategory.length > 0 ? (
            <div className="space-y-4">
              {incomeByCategory.map((category, index) => {
                const percentage = totalIncome > 0 ? (category.value / totalIncome) * 100 : 0;
                return (
                  <div key={category.name} className="space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span 
                          className="w-3 h-3 rounded-full" 
                          style={{ backgroundColor: COLORS[index % COLORS.length] }}
                        />
                        <span className="text-sm font-medium">{category.name}</span>
                      </div>
                      <span className="text-sm text-muted-foreground">
                        {formatCurrency(category.value)}
                      </span>
                    </div>
                    <div className="h-2 bg-muted rounded-full overflow-hidden">
                      <div 
                        className="h-full rounded-full transition-all" 
                        style={{ 
                          width: `${percentage}%`,
                          backgroundColor: COLORS[index % COLORS.length]
                        }}
                      />
                    </div>
                    <span className="text-xs text-muted-foreground">
                      {percentage.toFixed(1)}% do total
                    </span>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="h-[250px] md:h-[300px] flex items-center justify-center text-muted-foreground text-sm">
              Nenhuma receita registrada
            </div>
          )}
        </CardContent>
      </Card>

      {/* Gráfico de Barras - Receitas vs Despesas */}
      <Card className="lg:col-span-2">
        <CardHeader>
          <CardTitle className="text-base md:text-lg">Receitas vs Despesas Mensais</CardTitle>
        </CardHeader>
        <CardContent>
          {monthlyData.length > 0 ? (
            <ResponsiveContainer width="100%" height={250} className="md:h-[300px]">
              <BarChart data={monthlyData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis 
                  dataKey="month" 
                  tickFormatter={formatMonth}
                  angle={-45}
                  textAnchor="end"
                  height={60}
                />
                <YAxis tickFormatter={(value) => formatCurrency(value)} />
                <Tooltip
                  formatter={(value) => formatCurrency(Number(value))}
                  labelFormatter={(label) => `Mês: ${formatMonth(label)}`}
                />
                <Legend />
                <Bar
                  dataKey="receitas"
                  name="Receitas"
                  fill="hsl(var(--chart-2))"
                  radius={[8, 8, 0, 0]}
                />
                <Bar
                  dataKey="despesas"
                  name="Despesas"
                  fill="hsl(var(--chart-1))"
                  radius={[8, 8, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-[250px] md:h-[300px] flex items-center justify-center text-muted-foreground text-sm">
              Nenhuma transação registrada
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};
