import { useEffect, useState } from "react";
import { Bell, BellRing, Check, Trash2, TrendingUp, TrendingDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useNavigate } from "react-router-dom";

interface FinNotification {
  id: string;
  asset_symbol: string;
  asset_name: string;
  asset_type: string;
  variation_percent: number;
  threshold_percent: number;
  direction: string;
  price: number | null;
  message: string;
  read: boolean;
  created_at: string;
}

export const NotificationsBell = () => {
  const [items, setItems] = useState<FinNotification[]>([]);
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();

  const load = async () => {
    const { data } = await supabase
      .from("financial_notifications")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(30);
    setItems((data as any) || []);
  };

  useEffect(() => {
    load();
    let userId: string | null = null;
    supabase.auth.getUser().then(({ data }) => {
      userId = data.user?.id ?? null;
      if (!userId) return;
      const channel = supabase
        .channel("fin-notif")
        .on(
          "postgres_changes",
          { event: "INSERT", schema: "public", table: "financial_notifications", filter: `user_id=eq.${userId}` },
          (payload) => {
            const n = payload.new as FinNotification;
            setItems((prev) => [n, ...prev].slice(0, 30));
            const isUp = n.variation_percent >= 0;
            toast(n.asset_name, {
              description: `${isUp ? "📈" : "📉"} ${n.variation_percent.toFixed(2)}% — ${n.message}`,
              action: { label: "Ver", onClick: () => navigate("/financial-center") },
            });
          }
        )
        .subscribe();
      return () => { supabase.removeChannel(channel); };
    });
  }, [navigate]);

  const unread = items.filter((i) => !i.read).length;

  const markAllRead = async () => {
    const ids = items.filter((i) => !i.read).map((i) => i.id);
    if (!ids.length) return;
    await supabase.from("financial_notifications").update({ read: true }).in("id", ids);
    setItems((prev) => prev.map((i) => ({ ...i, read: true })));
  };

  const clearOne = async (id: string) => {
    await supabase.from("financial_notifications").delete().eq("id", id);
    setItems((prev) => prev.filter((i) => i.id !== id));
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="outline" size="sm" className={`h-10 w-10 p-0 relative ${unread > 0 ? "border-red-500/60 bg-red-500/10 hover:bg-red-500/20" : ""}`}>
          {unread > 0 ? (
            <BellRing className={`h-4 w-4 ${unread > 0 ? "text-red-400 animate-pulse" : ""}`} />
          ) : (
            <Bell className="h-4 w-4" />
          )}
          {unread > 0 && (
            <Badge className="absolute -top-1.5 -right-1.5 h-5 min-w-5 px-1 flex items-center justify-center bg-red-500 text-white text-[10px] font-black rounded-full border-2 border-background">
              {unread > 9 ? "9+" : unread}
            </Badge>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[360px] p-0">
        <div className="flex items-center justify-between px-4 py-3 border-b">
          <div>
            <p className="text-sm font-black">Notificações Financeiras</p>
            <p className="text-[10px] text-muted-foreground">Alertas de mercado do Assistente Flex</p>
          </div>
          {unread > 0 && (
            <Button size="sm" variant="ghost" className="h-7 text-[10px]" onClick={markAllRead}>
              <Check className="h-3 w-3 mr-1" /> Ler todas
            </Button>
          )}
        </div>
        <ScrollArea className="h-[360px]">
          {items.length === 0 ? (
            <div className="p-8 text-center">
              <Bell className="h-8 w-8 mx-auto text-muted-foreground/40 mb-2" />
              <p className="text-xs text-muted-foreground">Nenhuma notificação ainda.</p>
              <p className="text-[10px] text-muted-foreground/70 mt-1">Configure alertas no Centro Financeiro.</p>
            </div>
          ) : (
            <div className="divide-y">
              {items.map((n) => {
                const isUp = n.variation_percent >= 0;
                return (
                  <div key={n.id} className={`p-3 flex gap-3 group ${!n.read ? "bg-primary/5" : ""}`}>
                    <div className={`h-8 w-8 rounded-lg flex items-center justify-center shrink-0 ${isUp ? "bg-emerald-500/20 text-emerald-400" : "bg-red-500/20 text-red-400"}`}>
                      {isUp ? <TrendingUp className="h-4 w-4" /> : <TrendingDown className="h-4 w-4" />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-xs font-bold truncate">{n.asset_name}</p>
                        <span className={`text-[10px] font-mono font-black ${isUp ? "text-emerald-400" : "text-red-400"}`}>
                          {isUp ? "+" : ""}{Number(n.variation_percent).toFixed(2)}%
                        </span>
                      </div>
                      <p className="text-[11px] text-muted-foreground leading-snug mt-0.5">{n.message}</p>
                      <p className="text-[9px] text-muted-foreground/60 mt-1">
                        {new Date(n.created_at).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })}
                      </p>
                    </div>
                    <Button size="sm" variant="ghost" className="h-6 w-6 p-0 opacity-0 group-hover:opacity-100" onClick={() => clearOne(n.id)}>
                      <Trash2 className="h-3 w-3" />
                    </Button>
                  </div>
                );
              })}
            </div>
          )}
        </ScrollArea>
        <div className="p-2 border-t">
          <Button size="sm" variant="outline" className="w-full h-8 text-[11px]" onClick={() => { setOpen(false); navigate("/financial-center"); }}>
            Configurar alertas no Centro Financeiro
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
};
