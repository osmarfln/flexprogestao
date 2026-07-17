import { useState, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis, YAxis, CartesianGrid, Legend } from "recharts";
import { projectGrowth } from "@/utils/taxCalculator";
import { TrendingUp } from "lucide-react";

export const ProjectionSimulator = ({ initialValue }: { initialValue: number }) => {
  const [initial, setInitial] = useState(initialValue || 1000);
  const [monthly, setMonthly] = useState(500);
  const [rate, setRate] = useState(12); // % ao ano
  const [years, setYears] = useState(10);

  const data = useMemo(
    () => projectGrowth(initial, monthly, rate / 100, years),
    [initial, monthly, rate, years],
  );

  const final = data[data.length - 1];

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <TrendingUp className="h-5 w-5 text-emerald-500" />
          Simulador de Projeção
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <Label>Valor inicial (R$)</Label>
            <Input type="number" value={initial} onChange={e => setInitial(+e.target.value || 0)} />
          </div>
          <div>
            <Label>Aporte mensal (R$)</Label>
            <Input type="number" value={monthly} onChange={e => setMonthly(+e.target.value || 0)} />
          </div>
          <div>
            <Label>Rentabilidade anual: {rate}%</Label>
            <Slider value={[rate]} onValueChange={v => setRate(v[0])} min={0} max={30} step={0.5} />
          </div>
          <div>
            <Label>Prazo: {years} anos</Label>
            <Slider value={[years]} onValueChange={v => setYears(v[0])} min={1} max={30} step={1} />
          </div>
        </div>

        {final && (
          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-lg border bg-card p-3">
              <p className="text-xs text-muted-foreground">Investido</p>
              <p className="text-lg font-bold">R$ {final.contributed.toLocaleString("pt-BR", { maximumFractionDigits: 0 })}</p>
            </div>
            <div className="rounded-lg border bg-card p-3">
              <p className="text-xs text-muted-foreground">Rendimento</p>
              <p className="text-lg font-bold text-emerald-500">R$ {final.profit.toLocaleString("pt-BR", { maximumFractionDigits: 0 })}</p>
            </div>
            <div className="rounded-lg border bg-card p-3">
              <p className="text-xs text-muted-foreground">Total final</p>
              <p className="text-lg font-bold text-primary">R$ {final.value.toLocaleString("pt-BR", { maximumFractionDigits: 0 })}</p>
            </div>
          </div>
        )}

        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data}>
              <defs>
                <linearGradient id="colorValue" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="hsl(var(--primary))" stopOpacity={0.4} />
                  <stop offset="100%" stopColor="hsl(var(--primary))" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="colorContrib" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="hsl(var(--muted-foreground))" stopOpacity={0.3} />
                  <stop offset="100%" stopColor="hsl(var(--muted-foreground))" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
              <XAxis dataKey="year" tickFormatter={y => `${y}a`} />
              <YAxis tickFormatter={v => `R$${(v/1000).toFixed(0)}k`} />
              <Tooltip
                contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}
                formatter={(v: number) => `R$ ${v.toLocaleString("pt-BR", { maximumFractionDigits: 0 })}`}
              />
              <Legend />
              <Area type="monotone" dataKey="contributed" name="Investido" stroke="hsl(var(--muted-foreground))" fill="url(#colorContrib)" />
              <Area type="monotone" dataKey="value" name="Patrimônio" stroke="hsl(var(--primary))" fill="url(#colorValue)" />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        <div className="text-xs text-muted-foreground bg-muted/30 rounded p-3">
          💡 <strong>Referências:</strong> CDI ~10,5%/ano · Ibovespa histórico ~12%/ano · S&P 500 ~10%/ano ·
          IPCA (inflação) ~4,5%/ano. Rendimentos passados não garantem futuros.
        </div>
      </CardContent>
    </Card>
  );
};
