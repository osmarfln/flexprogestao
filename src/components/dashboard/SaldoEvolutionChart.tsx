import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Transaction } from "@/pages/Dashboard";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  ReferenceLine,
} from "recharts";
import { TrendingUp } from "lucide-react";

interface SaldoEvolutionChartProps {
  transactions: Transaction[];
}

interface MonthData {
  month: string;
  saldo: number;
  tendencia?: number;
  previsao?: number;
  tipo: "historico" | "previsao";
}

// Helper para converter string de data para Date local (evita problemas de fuso horário)
const parseLocalDate = (dateString: string): Date => {
  const [year, month, day] = dateString.split('-').map(Number);
  return new Date(year, month - 1, day);
};

export const SaldoEvolutionChart = ({ transactions }: SaldoEvolutionChartProps) => {
  // Verificar se há dados suficientes para análise
  if (transactions.length < 2) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <TrendingUp className="w-5 h-5" />
            Evolução do Saldo e Previsão
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="h-[400px] flex items-center justify-center text-muted-foreground">
            <div className="text-center">
              <p className="mb-2">📊 Dados insuficientes para análise de tendência</p>
              <p className="text-sm">Adicione pelo menos 2 transações em meses diferentes</p>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  // Agrupar transações por mês e calcular saldo acumulado
  const monthlyData = transactions.reduce((acc, transaction) => {
    const date = parseLocalDate(transaction.data_vencimento);
    const monthYear = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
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
  monthlyData.sort((a, b) => a.month.localeCompare(b.month));

  // Calcular saldo acumulado
  let saldoAcumulado = 0;
  const evolutionData: MonthData[] = monthlyData.map((data) => {
    const saldoMes = data.receitas - data.despesas;
    saldoAcumulado += saldoMes;
    return {
      month: data.month,
      saldo: saldoAcumulado,
      tipo: "historico" as const,
    };
  });

  // Calcular tendência linear (regressão linear simples)
  if (evolutionData.length >= 2) {
    const n = evolutionData.length;
    const sumX = evolutionData.reduce((sum, _, i) => sum + i, 0);
    const sumY = evolutionData.reduce((sum, data) => sum + data.saldo, 0);
    const sumXY = evolutionData.reduce((sum, data, i) => sum + i * data.saldo, 0);
    const sumX2 = evolutionData.reduce((sum, _, i) => sum + i * i, 0);

    const slope = (n * sumXY - sumX * sumY) / (n * sumX2 - sumX * sumX);
    const intercept = (sumY - slope * sumX) / n;

    // Adicionar linha de tendência aos dados históricos
    evolutionData.forEach((data, i) => {
      data.tendencia = slope * i + intercept;
    });

    // Gerar previsões para os próximos 3 meses
    const lastDate = new Date(evolutionData[evolutionData.length - 1].month + "-01");
    const lastSaldo = evolutionData[evolutionData.length - 1].saldo;
    
    for (let i = 1; i <= 3; i++) {
      const nextDate = new Date(lastDate);
      nextDate.setMonth(nextDate.getMonth() + i);
      const monthYear = `${nextDate.getFullYear()}-${String(nextDate.getMonth() + 1).padStart(2, "0")}`;
      
      const previsaoSaldo = slope * (n - 1 + i) + intercept;
      
      evolutionData.push({
        month: monthYear,
        saldo: lastSaldo, // Manter o último saldo histórico para conexão visual
        previsao: previsaoSaldo,
        tendencia: previsaoSaldo,
        tipo: "previsao",
      });
    }
  }

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat("pt-BR", {
      style: "currency",
      currency: "BRL",
      minimumFractionDigits: 0,
    }).format(value);
  };

  const formatMonth = (month: string) => {
    const [year, m] = month.split("-");
    const monthNames = [
      "Jan", "Fev", "Mar", "Abr", "Mai", "Jun",
      "Jul", "Ago", "Set", "Out", "Nov", "Dez"
    ];
    return `${monthNames[Number(m) - 1]}/${year.slice(2)}`;
  };

  // Calcular estatísticas
  const saldoAtual = evolutionData.length > 0 
    ? evolutionData.filter(d => d.tipo === "historico").slice(-1)[0]?.saldo || 0
    : 0;
  
  const previsaoProximoMes = evolutionData.find(d => d.tipo === "previsao")?.previsao || 0;
  const tendenciaPercent = evolutionData.length >= 2
    ? ((previsaoProximoMes - saldoAtual) / Math.abs(saldoAtual || 1)) * 100
    : 0;

  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      const isPrevisao = payload[0].payload.tipo === "previsao";
      return (
        <div className="bg-background border border-border rounded-lg p-3 shadow-lg">
          <p className="font-semibold mb-2">
            {formatMonth(label)}
            {isPrevisao && " (Previsão)"}
          </p>
          {payload.map((entry: any, index: number) => (
            <p
              key={index}
              className="text-sm"
              style={{ color: entry.color }}
            >
              {entry.name}: {formatCurrency(entry.value)}
            </p>
          ))}
        </div>
      );
    }
    return null;
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <TrendingUp className="w-5 h-5" />
            Evolução do Saldo e Previsão
          </CardTitle>
          {evolutionData.length >= 2 && (
            <div className="flex items-center gap-2">
              <span className="text-sm text-muted-foreground">Tendência:</span>
              <span
                className={`text-sm font-semibold ${
                  tendenciaPercent >= 0 ? "text-green-600" : "text-red-600"
                }`}
              >
                {tendenciaPercent >= 0 ? "+" : ""}
                {tendenciaPercent.toFixed(1)}%
              </span>
            </div>
          )}
        </div>
      </CardHeader>
      <CardContent>
        {evolutionData.length > 0 ? (
          <>
            <ResponsiveContainer width="100%" height={400}>
              <LineChart data={evolutionData}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis
                  dataKey="month"
                  tickFormatter={formatMonth}
                  angle={-45}
                  textAnchor="end"
                  height={80}
                  stroke="hsl(var(--foreground))"
                />
                <YAxis
                  tickFormatter={(value) => formatCurrency(value)}
                  stroke="hsl(var(--foreground))"
                />
                <Tooltip content={<CustomTooltip />} />
                <Legend />
                <ReferenceLine y={0} stroke="hsl(var(--muted-foreground))" strokeDasharray="3 3" />
                
                {/* Linha de Saldo Histórico */}
                <Line
                  type="monotone"
                  dataKey="saldo"
                  name="Saldo Real"
                  stroke="hsl(var(--primary))"
                  strokeWidth={3}
                  dot={{ fill: "hsl(var(--primary))", r: 5 }}
                  activeDot={{ r: 7 }}
                  connectNulls
                />
                
                {/* Linha de Tendência */}
                {evolutionData.some(d => d.tendencia) && (
                  <Line
                    type="monotone"
                    dataKey="tendencia"
                    name="Tendência"
                    stroke="hsl(var(--chart-3))"
                    strokeWidth={2}
                    strokeDasharray="5 5"
                    dot={false}
                  />
                )}
                
                {/* Linha de Previsão */}
                {evolutionData.some(d => d.previsao) && (
                  <Line
                    type="monotone"
                    dataKey="previsao"
                    name="Previsão"
                    stroke="hsl(var(--chart-2))"
                    strokeWidth={2}
                    strokeDasharray="3 3"
                    dot={{ fill: "hsl(var(--chart-2))", r: 4 }}
                  />
                )}
              </LineChart>
            </ResponsiveContainer>
            
            <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="p-4 bg-muted rounded-lg">
                <div className="text-sm text-muted-foreground mb-1">Saldo Atual</div>
                <div className={`text-2xl font-bold ${saldoAtual >= 0 ? "text-green-600" : "text-red-600"}`}>
                  {formatCurrency(saldoAtual)}
                </div>
              </div>
              
              <div className="p-4 bg-muted rounded-lg">
                <div className="text-sm text-muted-foreground mb-1">Previsão Próximo Mês</div>
                <div className={`text-2xl font-bold ${previsaoProximoMes >= 0 ? "text-green-600" : "text-red-600"}`}>
                  {formatCurrency(previsaoProximoMes)}
                </div>
              </div>
              
              <div className="p-4 bg-muted rounded-lg">
                <div className="text-sm text-muted-foreground mb-1">Variação Prevista</div>
                <div className={`text-2xl font-bold ${tendenciaPercent >= 0 ? "text-green-600" : "text-red-600"}`}>
                  {tendenciaPercent >= 0 ? "+" : ""}
                  {tendenciaPercent.toFixed(1)}%
                </div>
              </div>
            </div>

            <div className="mt-4 p-4 bg-muted/50 rounded-lg">
              <p className="text-sm text-muted-foreground">
                <strong>📊 Análise:</strong> A linha azul sólida mostra o saldo real acumulado. 
                A linha tracejada laranja indica a tendência baseada no histórico. 
                A linha tracejada verde projeta o saldo para os próximos 3 meses.
                {tendenciaPercent > 0 
                  ? " Sua tendência é positiva! Continue assim para aumentar seu patrimônio."
                  : tendenciaPercent < -5
                  ? " ⚠️ Atenção: Tendência negativa detectada. Considere revisar suas despesas."
                  : " Tendência estável. Monitore suas finanças regularmente."}
              </p>
            </div>
          </>
        ) : (
          <div className="h-[400px] flex items-center justify-center text-muted-foreground">
            Adicione transações para ver a evolução do saldo
          </div>
        )}
      </CardContent>
    </Card>
  );
};
