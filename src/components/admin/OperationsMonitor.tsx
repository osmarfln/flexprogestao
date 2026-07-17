import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Activity,
  ArrowDownRight,
  ArrowUpRight,
  Users,
  RefreshCcw,
  AlertTriangle,
  CalendarClock,
  ShieldAlert,
  BellRing,
  CheckCircle2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { format, subDays, differenceInDays } from "date-fns";
import { ptBR } from "date-fns/locale";

interface AdminTx {
  id: string;
  descricao: string;
  valor: number;
  tipo: string;
  status: string;
  created_at: string;
}

interface AlertItem {
  id: string;
  severity: "high" | "medium" | "low";
  icon: "renewal" | "expired" | "suspicious";
  title: string;
  description: string;
  time: string;
}

export const OperationsMonitor = () => {
  const [loading, setLoading] = useState(true);
  const [adminTx, setAdminTx] = useState<AdminTx[]>([]);
  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  const [pendingRenewals, setPendingRenewals] = useState(0);
  const [expiredSubs, setExpiredSubs] = useState(0);
  const [expiringSoon, setExpiringSoon] = useState(0);
  const [newUsers7d, setNewUsers7d] = useState(0);
  const [activeSubs, setActiveSubs] = useState(0);

  const load = async () => {
    setLoading(true);
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      const now = new Date();
      const d7 = subDays(now, 7).toISOString();
      const in7 = new Date();
      in7.setDate(in7.getDate() + 7);

      const [
        { data: myTx },
        { data: renewals },
        { data: profs },
        { data: payments },
        { count: newU },
      ] = await Promise.all([
        supabase
          .from("transactions")
          .select("id,descricao,valor,tipo,status,created_at")
          .eq("user_id", user.id)
          .order("created_at", { ascending: false })
          .limit(15),
        supabase
          .from("subscription_renewal_requests")
          .select("id,user_id,requested_at,status,attachment_path,notes")
          .order("requested_at", { ascending: false })
          .limit(50),
        supabase.from("profiles").select("id,full_name,email,authorized"),
        supabase
          .from("subscription_payments")
          .select("user_id,expires_at,confirmed_at")
          .order("expires_at", { ascending: false }),
        supabase
          .from("profiles")
          .select("id", { count: "exact", head: true })
          .gte("created_at", d7),
      ]);

      setAdminTx((myTx || []) as AdminTx[]);
      setNewUsers7d(newU || 0);

      const profMap = new Map((profs || []).map((p: any) => [p.id, p]));

      // Latest payment per user
      const latestPay = new Map<string, { expires_at: string }>();
      (payments || []).forEach((p: any) => {
        if (!latestPay.has(p.user_id)) latestPay.set(p.user_id, p);
      });

      let active = 0;
      let expired = 0;
      let expSoon = 0;
      const alertList: AlertItem[] = [];

      latestPay.forEach((p, uid) => {
        const exp = new Date(p.expires_at);
        const diff = differenceInDays(exp, now);
        if (diff >= 0) {
          active += 1;
          if (diff <= 7) {
            expSoon += 1;
            const prof: any = profMap.get(uid);
            alertList.push({
              id: `exp-${uid}`,
              severity: diff <= 2 ? "high" : "medium",
              icon: "expired",
              title: `Assinatura expira em ${diff}d`,
              description: `${prof?.full_name || prof?.email || "Usuário"}`,
              time: p.expires_at,
            });
          }
        } else {
          expired += 1;
          const prof: any = profMap.get(uid);
          alertList.push({
            id: `late-${uid}`,
            severity: "high",
            icon: "expired",
            title: `Pagamento atrasado (${Math.abs(diff)}d)`,
            description: `${prof?.full_name || prof?.email || "Usuário"} — assinatura vencida`,
            time: p.expires_at,
          });
        }
      });

      setActiveSubs(active);
      setExpiredSubs(expired);
      setExpiringSoon(expSoon);

      // Renewal alerts
      const pending = (renewals || []).filter((r: any) => r.status === "pending");
      setPendingRenewals(pending.length);

      pending.forEach((r: any) => {
        const prof: any = profMap.get(r.user_id);
        const days = differenceInDays(now, new Date(r.requested_at));
        alertList.push({
          id: `ren-${r.id}`,
          severity: days >= 2 ? "high" : "medium",
          icon: "renewal",
          title: `Solicitação de renovação pendente${days > 0 ? ` (${days}d)` : ""}`,
          description: `${prof?.full_name || prof?.email || "Usuário"}${
            !r.attachment_path ? " — sem comprovante" : ""
          }`,
          time: r.requested_at,
        });
      });

      // Suspicious: renewals rejected recently + repeated pending from same user
      const perUserPending = new Map<string, number>();
      pending.forEach((r: any) => {
        perUserPending.set(r.user_id, (perUserPending.get(r.user_id) || 0) + 1);
      });
      perUserPending.forEach((count, uid) => {
        if (count >= 2) {
          const prof: any = profMap.get(uid);
          alertList.push({
            id: `sus-multi-${uid}`,
            severity: "high",
            icon: "suspicious",
            title: `Múltiplas renovações pendentes (${count})`,
            description: `${prof?.full_name || prof?.email || "Usuário"} — possível operação suspeita`,
            time: new Date().toISOString(),
          });
        }
      });

      // Suspicious: pending without attachment older than 1d
      pending
        .filter((r: any) => !r.attachment_path && differenceInDays(now, new Date(r.requested_at)) >= 1)
        .forEach((r: any) => {
          const prof: any = profMap.get(r.user_id);
          alertList.push({
            id: `sus-noatt-${r.id}`,
            severity: "medium",
            icon: "suspicious",
            title: "Renovação sem comprovante",
            description: `${prof?.full_name || prof?.email || "Usuário"} — aguardando anexo`,
            time: r.requested_at,
          });
        });

      // Sort: high first, then by time desc
      const sevRank = { high: 0, medium: 1, low: 2 };
      alertList.sort((a, b) => {
        if (sevRank[a.severity] !== sevRank[b.severity])
          return sevRank[a.severity] - sevRank[b.severity];
        return new Date(b.time).getTime() - new Date(a.time).getTime();
      });
      setAlerts(alertList);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    const ch = supabase
      .channel("admin-alerts")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "subscription_renewal_requests" },
        () => load()
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "subscription_payments" },
        () => load()
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "profiles" },
        () => load()
      )
      .subscribe();
    const interval = setInterval(load, 60_000);
    return () => {
      supabase.removeChannel(ch);
      clearInterval(interval);
    };
  }, []);

  const currency = (v: number) =>
    new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(v);

  const totalAlerts = alerts.length;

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

      {/* KPI: admin scoped only (subscriptions / renewals / users) */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <Card className={totalAlerts > 0 ? "border-destructive/50" : ""}>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium flex items-center gap-2 text-muted-foreground">
              <BellRing className={`w-3.5 h-3.5 ${totalAlerts > 0 ? "text-destructive animate-pulse" : ""}`} />
              Alertas ativos
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className={`text-2xl font-bold ${totalAlerts > 0 ? "text-destructive" : ""}`}>
              {totalAlerts}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium flex items-center gap-2 text-muted-foreground">
              <BellRing className="w-3.5 h-3.5" /> Renovações pendentes
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{pendingRenewals}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium flex items-center gap-2 text-red-500">
              <AlertTriangle className="w-3.5 h-3.5" /> Vencidas
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-red-500">{expiredSubs}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium flex items-center gap-2 text-amber-500">
              <CalendarClock className="w-3.5 h-3.5" /> Vencem em 7d
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-amber-500">{expiringSoon}</div>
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
            <p className="text-xs text-muted-foreground mt-1">
              {activeSubs} assinaturas ativas
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Alerts feed */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-destructive" />
              Alertas em tempo real
              {totalAlerts > 0 && (
                <Badge variant="destructive" className="ml-1">
                  {totalAlerts}
                </Badge>
              )}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2 max-h-[500px] overflow-y-auto">
              {alerts.length === 0 && (
                <div className="flex flex-col items-center justify-center py-10 text-muted-foreground">
                  <CheckCircle2 className="w-10 h-10 text-green-500 mb-2" />
                  <p className="text-sm">Nenhum alerta ativo</p>
                  <p className="text-xs">Tudo funcionando normalmente</p>
                </div>
              )}
              {alerts.map((a) => {
                const border =
                  a.severity === "high"
                    ? "border-destructive/50 bg-destructive/5"
                    : a.severity === "medium"
                    ? "border-amber-500/40 bg-amber-500/5"
                    : "border-border";
                const Icon =
                  a.icon === "renewal" ? BellRing : a.icon === "suspicious" ? ShieldAlert : AlertTriangle;
                const iconColor =
                  a.severity === "high" ? "text-destructive" : a.severity === "medium" ? "text-amber-500" : "text-muted-foreground";
                return (
                  <div key={a.id} className={`flex items-start gap-3 p-3 border rounded-lg ${border}`}>
                    <Icon className={`w-4 h-4 mt-0.5 ${iconColor}`} />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium">{a.title}</p>
                      <p className="text-xs text-muted-foreground truncate">{a.description}</p>
                    </div>
                    <Badge
                      variant={a.severity === "high" ? "destructive" : "secondary"}
                      className="shrink-0 text-[10px]"
                    >
                      {a.severity === "high" ? "URGENTE" : a.severity === "medium" ? "ATENÇÃO" : "INFO"}
                    </Badge>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>

        {/* Admin's own recent operations */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Activity className="w-4 h-4" />
              Minhas operações
            </CardTitle>
            <p className="text-xs text-muted-foreground">
              Somente as suas transações — os demais usuários gerenciam as próprias finanças de forma privada.
            </p>
          </CardHeader>
          <CardContent>
            <div className="space-y-2 max-h-[500px] overflow-y-auto">
              {adminTx.length === 0 && (
                <p className="text-sm text-muted-foreground text-center py-8">
                  Nenhuma operação recente
                </p>
              )}
              {adminTx.map((t) => (
                <div
                  key={t.id}
                  className="flex items-center justify-between p-3 border border-border rounded-lg text-sm"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`h-8 w-8 rounded-full flex items-center justify-center shrink-0 ${
                        t.tipo === "receita"
                          ? "bg-green-500/10 text-green-600"
                          : "bg-red-500/10 text-red-600"
                      }`}
                    >
                      {t.tipo === "receita" ? (
                        <ArrowUpRight className="w-4 h-4" />
                      ) : (
                        <ArrowDownRight className="w-4 h-4" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="font-medium truncate">{t.descricao || "(sem descrição)"}</p>
                      <p className="text-xs text-muted-foreground">
                        {format(new Date(t.created_at), "dd/MM HH:mm", { locale: ptBR })}
                      </p>
                    </div>
                  </div>
                  <p
                    className={`font-semibold shrink-0 ml-3 ${
                      t.tipo === "receita" ? "text-green-600" : "text-red-600"
                    }`}
                  >
                    {t.tipo === "receita" ? "+" : "-"} {currency(Number(t.valor))}
                  </p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};
