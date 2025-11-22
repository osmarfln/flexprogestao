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

  // Dados para gráfico de barras - Receitas vs Despesas por mês
  const monthlyData = transactions.reduce((acc, transaction) => {
    const date = new Date(transaction.data_vencimento);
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
      <Card>
        <CardHeader>
          <CardTitle className="text-base md:text-lg">Despesas por Categoria</CardTitle>
        </CardHeader>
        <CardContent>
          {expensesByCategory.length > 0 ? (
            <ResponsiveContainer width="100%" height={250} className="md:h-[300px]">
              <PieChart>
                <Pie
                  data={expensesByCategory}
                  cx="50%"
                  cy="50%"
                  labelLine={false}
                  label={({ name, percent }) =>
                    `${name}: ${(percent * 100).toFixed(0)}%`
                  }
                  outerRadius={80}
                  fill="#8884d8"
                  dataKey="value"
                  className="text-xs md:text-sm"
                >
                  {expensesByCategory.map((entry, index) => (
                    <Cell
                      key={`cell-${index}`}
                      fill={COLORS[index % COLORS.length]}
                    />
                  ))}
                </Pie>
                <Tooltip formatter={(value) => formatCurrency(Number(value))} />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-[250px] md:h-[300px] flex items-center justify-center text-muted-foreground text-sm">
              Nenhuma despesa registrada
            </div>
          )}
        </CardContent>
      </Card>

      {/* Gráfico de Barras - Receitas vs Despesas */}
      <Card>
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
