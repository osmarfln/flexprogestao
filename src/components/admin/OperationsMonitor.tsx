import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Activity, ArrowDownRight, ArrowUpRight, Users, Zap, RefreshCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { format, subDays, subHours } from "date-fns";
import { ptBR } from "date-fns/locale";

interface RecentTx {
  id: string;
  user_id: string;
  descricao: string;
  valor: number;
  tipo: string;
  status: string;
  created_at: string;
  userName?: string;
  userEmail?: string;
}

interface TopUser {
  user_id: string;
  name: string;
  email: string;
  count: number;
  total: number;
}

export const OperationsMonitor = () => {
  const [loading, setLoading] = useState(true);
  const [recent, setRecent] = useState<RecentTx[]>([]);
  const [tx24h, setTx24h] = useState(0);
  const [newUsers7d, setNewUsers7d] = useState(0);
  const [revenue30d, setRevenue30d] = useState(0);
  const [expense30d, setExpense30d] = useState(0);
  const [activeUsers7d, setActiveUsers7d] = useState(0);
  const [topUsers, setTopUsers] = useState<TopUser[]>([]);

  const load = async () => {
    setLoading(true);
    try {
      const now = new Date();
      const h24 = subHours(now, 24).toISOString();
      const d7 = subDays(now, 7).toISOString();
      const d30 = subDays(now, 30).toISOString();

      const [{ data: recentData }, { count: c24 }, { count: newU }, { data: last30 }, { data: profs }] = await Promise.all([
        supabase.from("transactions").select("id,user_id,descricao,valor,tipo,status,created_at").order("created_at", { ascending: false }).limit(20),
        supabase.from("transactions").select("id", { count: "exact", head: true }).gte("created_at", h24),
        supabase.from("profiles").select("id", { count: "exact", head: true }).gte("created_at", d7),
        supabase.from("transactions").select("user_id,valor,tipo,created_at").gte("created_at", d30),
        supabase.from("profiles").select("id,full_name,email"),
      ]);

      const profMap = new Map((profs || []).map((p: any) => [p.id, p]));

      setRecent(
        (recentData || []).map((t: any) => ({
          ...t,
          userName: profMap.get(t.user_id)?.full_name || "Sem nome",
          userEmail: profMap.get(t.user_id)?.email || "-",
        }))
      );
      setTx24h(c24 || 0);
      setNewUsers7d(newU || 0);

      let rev = 0, exp = 0;
      const activity = new Map<string, { count: number; total: number }>();
      const activeSet = new Set<string>();
      const d7Ts = new Date(d7).getTime();

      (last30 || []).forEach((t: any) => {
        const v = Number(t.valor) || 0;
        if (t.tipo === "receita") rev += v;
        else exp += v;
        const cur = activity.get(t.user_id) || { count: 0, total: 0 };
        cur.count += 1;
        cur.total += v;
        activity.set(t.user_id, cur);
        if (new Date(t.created_at).getTime() >= d7Ts) activeSet.add(t.user_id);
      });

      setRevenue30d(rev);
      setExpense30d(exp);
      setActiveUsers7d(activeSet.size);

      const top = Array.from(activity.entries())
        .map(([user_id, v]) => ({
          user_id,
          name: profMap.get(user_id)?.full_name || "Sem nome",
          email: profMap.get(user_id)?.email || "-",
          count: v.count,
          total: v.total,
        }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 5);
      setTopUsers(top);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    const ch = supabase
      .channel("admin-ops-monitor")
      .on("postgres_changes", { event: "*", schema: "public", table: "transactions" }, () => load())
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, []);

  const currency = (v: number) =>
    new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(v);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2 w-2 bg-green-500"></span>
          </span>
          Monitor em tempo real
        </div>
        <Button size="sm" variant="outline" onClick={load} disabled={loading}>
          <RefreshCcw className={`w-4 h-4 mr-2 ${loading ? "animate-spin" : ""}`} />
          Atualizar
        </Button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium flex items-center gap-2 text-muted-foreground">
              <Zap className="w-3.5 h-3.5" /> Transações (24h)
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{tx24h}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium flex items-center gap-2 text-muted-foreground">
              <Users className="w-3.5 h-3.5" /> Novos usuários (7d)
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{newUsers7d}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium flex items-center gap-2 text-muted-foreground">
              <Activity className="w-3.5 h-3.5" /> Ativos (7d)
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{activeUsers7d}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium flex items-center gap-2 text-green-600">
              <ArrowUpRight className="w-3.5 h-3.5" /> Receitas (30d)
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-lg font-bold text-green-600">{currency(revenue30d)}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium flex items-center gap-2 text-red-600">
              <ArrowDownRight className="w-3.5 h-3.5" /> Despesas (30d)
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-lg font-bold text-red-600">{currency(expense30d)}</div>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">Últimas operações</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2 max-h-[500px] overflow-y-auto">
              {recent.length === 0 && (
                <p className="text-sm text-muted-foreground text-center py-8">Nenhuma operação recente</p>
              )}
              {recent.map((t) => (
                <div key={t.id} className="flex items-center justify-between p-3 border border-border rounded-lg text-sm">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className={`h-8 w-8 rounded-full flex items-center justify-center shrink-0 ${t.tipo === "receita" ? "bg-green-500/10 text-green-600" : "bg-red-500/10 text-red-600"}`}>
                      {t.tipo === "receita" ? <ArrowUpRight className="w-4 h-4" /> : <ArrowDownRight className="w-4 h-4" />}
                    </div>
                    <div className="min-w-0">
                      <p className="font-medium truncate">{t.descricao || "(sem descrição)"}</p>
                      <p className="text-xs text-muted-foreground truncate">
                        {t.userName} · {t.userEmail}
                      </p>
                    </div>
                  </div>
                  <div className="text-right shrink-0 ml-3">
                    <p className={`font-semibold ${t.tipo === "receita" ? "text-green-600" : "text-red-600"}`}>
                      {t.tipo === "receita" ? "+" : "-"} {currency(Number(t.valor))}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {format(new Date(t.created_at), "dd/MM HH:mm", { locale: ptBR })}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Top usuários (30d)</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {topUsers.length === 0 && (
                <p className="text-sm text-muted-foreground text-center py-8">Sem dados</p>
              )}
              {topUsers.map((u, i) => (
                <div key={u.user_id} className="flex items-center gap-3">
                  <div className="h-8 w-8 rounded-full bg-primary/10 text-primary flex items-center justify-center text-sm font-bold">
                    {i + 1}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-medium text-sm truncate">{u.name}</p>
                    <p className="text-xs text-muted-foreground truncate">{u.email}</p>
                  </div>
                  <Badge variant="secondary">{u.count} ops</Badge>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};
