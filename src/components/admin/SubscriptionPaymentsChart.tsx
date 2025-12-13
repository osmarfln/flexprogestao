import { useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend } from "recharts";
import { format, parseISO, startOfDay, subDays } from "date-fns";
import { ptBR } from "date-fns/locale";

interface SubscriptionPayment {
  id: string;
  user_id: string;
  amount: number;
  payment_method: string;
  payment_date: string;
  payment_time: string;
  expires_at: string;
  confirmed_at: string | null;
  notes: string | null;
}

interface SubscriptionPaymentsChartProps {
  payments: SubscriptionPayment[];
}

const COLORS = ["hsl(var(--primary))", "hsl(var(--chart-2))", "hsl(var(--chart-3))", "hsl(var(--chart-4))"];

export const SubscriptionPaymentsChart = ({ payments }: SubscriptionPaymentsChartProps) => {
  // Parse local date helper
  const parseLocalDate = (dateString: string) => {
    const [year, month, day] = dateString.split('-').map(Number);
    return new Date(year, month - 1, day);
  };

  // Data for payments by day (last 7 days)
  const dailyData = useMemo(() => {
    const last7Days = Array.from({ length: 7 }, (_, i) => {
      const date = subDays(new Date(), 6 - i);
      return {
        date: format(date, "yyyy-MM-dd"),
        label: format(date, "dd/MM", { locale: ptBR }),
        count: 0,
        total: 0,
      };
    });

    payments.forEach((payment) => {
      const dayIndex = last7Days.findIndex(d => d.date === payment.payment_date);
      if (dayIndex !== -1) {
        last7Days[dayIndex].count += 1;
        last7Days[dayIndex].total += Number(payment.amount);
      }
    });

    return last7Days;
  }, [payments]);

  // Data for payments by hour
  const hourlyData = useMemo(() => {
    const hours: { [key: string]: { count: number; total: number } } = {};
    
    payments.forEach((payment) => {
      const hour = payment.payment_time.split(":")[0];
      if (!hours[hour]) {
        hours[hour] = { count: 0, total: 0 };
      }
      hours[hour].count += 1;
      hours[hour].total += Number(payment.amount);
    });

    return Object.entries(hours)
      .map(([hour, data]) => ({
        hour: `${hour}h`,
        pagamentos: data.count,
        valor: data.total,
      }))
      .sort((a, b) => parseInt(a.hour) - parseInt(b.hour));
  }, [payments]);

  // Stats
  const stats = useMemo(() => {
    const totalPayments = payments.length;
    const totalAmount = payments.reduce((acc, p) => acc + Number(p.amount), 0);
    const avgAmount = totalPayments > 0 ? totalAmount / totalPayments : 0;

    return {
      totalPayments,
      totalAmount,
      avgAmount,
    };
  }, [payments]);

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat("pt-BR", {
      style: "currency",
      currency: "BRL",
    }).format(value);
  };

  return (
    <div className="space-y-6">
      {/* Stats Summary */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="text-center">
              <p className="text-sm text-muted-foreground">Total de Pagamentos</p>
              <p className="text-3xl font-bold text-primary">{stats.totalPayments}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="text-center">
              <p className="text-sm text-muted-foreground">Receita Total</p>
              <p className="text-3xl font-bold text-green-600">{formatCurrency(stats.totalAmount)}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="text-center">
              <p className="text-sm text-muted-foreground">Ticket Médio</p>
              <p className="text-3xl font-bold">{formatCurrency(stats.avgAmount)}</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Daily Payments Chart */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Pagamentos por Dia (Últimos 7 dias)</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={250}>
              <BarChart data={dailyData}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                <XAxis dataKey="label" className="text-xs" />
                <YAxis className="text-xs" />
                <Tooltip
                  formatter={(value: number, name: string) => [
                    name === "total" ? formatCurrency(value) : value,
                    name === "total" ? "Valor" : "Qtd",
                  ]}
                  contentStyle={{
                    backgroundColor: "hsl(var(--card))",
                    border: "1px solid hsl(var(--border))",
                    borderRadius: "8px",
                  }}
                />
                <Bar dataKey="count" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} name="Pagamentos" />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Hourly Distribution Chart */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Distribuição por Horário</CardTitle>
          </CardHeader>
          <CardContent>
            {hourlyData.length > 0 ? (
              <ResponsiveContainer width="100%" height={250}>
                <BarChart data={hourlyData}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                  <XAxis dataKey="hour" className="text-xs" />
                  <YAxis className="text-xs" />
                  <Tooltip
                    formatter={(value: number, name: string) => [
                      name === "valor" ? formatCurrency(value) : value,
                      name === "valor" ? "Valor" : "Qtd",
                    ]}
                    contentStyle={{
                      backgroundColor: "hsl(var(--card))",
                      border: "1px solid hsl(var(--border))",
                      borderRadius: "8px",
                    }}
                  />
                  <Bar dataKey="pagamentos" fill="hsl(var(--chart-2))" radius={[4, 4, 0, 0]} name="Pagamentos" />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex items-center justify-center h-[250px] text-muted-foreground">
                Nenhum pagamento registrado
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
};
