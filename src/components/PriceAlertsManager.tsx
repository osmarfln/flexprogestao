import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Bell, Plus, Trash2, ArrowUp, ArrowDown, ArrowUpDown } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface Alert {
  id: string;
  asset_symbol: string;
  asset_name: string;
  asset_type: "index" | "crypto";
  threshold_percent: number;
  direction: "up" | "down" | "both";
  enabled: boolean;
}

interface AssetOption {
  symbol: string;
  name: string;
  type: "index" | "crypto";
}

export const PriceAlertsManager = ({ assets }: { assets: AssetOption[] }) => {
  const [open, setOpen] = useState(false);
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [loading, setLoading] = useState(false);
  const [symbol, setSymbol] = useState("");
  const [threshold, setThreshold] = useState("3");
  const [direction, setDirection] = useState<"up" | "down" | "both">("both");

  const load = async () => {
    const { data } = await supabase.from("price_alerts").select("*").order("created_at", { ascending: false });
    setAlerts((data as any) || []);
  };

  useEffect(() => { if (open) load(); }, [open]);

  const add = async () => {
    const asset = assets.find((a) => a.symbol === symbol);
    if (!asset) return toast.error("Selecione um ativo");
    const th = parseFloat(threshold);
    if (!th || th <= 0) return toast.error("Informe um percentual válido");
    setLoading(true);
    const { data: user } = await supabase.auth.getUser();
    const { error } = await supabase.from("price_alerts").insert({
      user_id: user.user!.id,
      asset_symbol: asset.symbol,
      asset_name: asset.name,
      asset_type: asset.type,
      threshold_percent: th,
      direction,
    });
    setLoading(false);
    if (error) return toast.error(error.message);
    toast.success("Alerta criado!");
    setSymbol("");
    setThreshold("3");
    load();
  };

  const toggle = async (id: string, enabled: boolean) => {
    await supabase.from("price_alerts").update({ enabled }).eq("id", id);
    setAlerts((prev) => prev.map((a) => (a.id === id ? { ...a, enabled } : a)));
  };

  const remove = async (id: string) => {
    await supabase.from("price_alerts").delete().eq("id", id);
    setAlerts((prev) => prev.filter((a) => a.id !== id));
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="gap-2">
          <Bell className="h-4 w-4" />
          Alertas de Mercado
          {alerts.filter((a) => a.enabled).length > 0 && (
            <span className="text-[10px] font-black bg-primary/20 text-primary px-1.5 py-0.5 rounded">
              {alerts.filter((a) => a.enabled).length}
            </span>
          )}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Bell className="h-5 w-5 text-primary" /> Alertas de Variação
          </DialogTitle>
          <DialogDescription>
            Receba notificações do Assistente Flex quando um ativo variar acima do percentual definido no dia.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="p-4 rounded-lg border bg-muted/20 space-y-3">
            <p className="text-xs font-black uppercase tracking-widest text-muted-foreground">Novo alerta</p>
            <div className="grid grid-cols-1 md:grid-cols-[1fr,120px,140px,auto] gap-2 items-end">
              <div>
                <Label className="text-[10px]">Ativo</Label>
                <Select value={symbol} onValueChange={setSymbol}>
                  <SelectTrigger><SelectValue placeholder="Selecione..." /></SelectTrigger>
                  <SelectContent className="max-h-64">
                    {assets.map((a) => (
                      <SelectItem key={a.symbol} value={a.symbol}>
                        <span className="text-[10px] font-mono mr-2 opacity-60">{a.type === "crypto" ? "🪙" : "📊"}</span>
                        {a.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-[10px]">Variação (%)</Label>
                <Input type="number" step="0.1" min="0.1" value={threshold} onChange={(e) => setThreshold(e.target.value)} />
              </div>
              <div>
                <Label className="text-[10px]">Direção</Label>
                <Select value={direction} onValueChange={(v: any) => setDirection(v)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="both">Alta ou Queda</SelectItem>
                    <SelectItem value="up">Só Alta</SelectItem>
                    <SelectItem value="down">Só Queda</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <Button onClick={add} disabled={loading} size="sm" className="gap-1">
                <Plus className="h-4 w-4" /> Adicionar
              </Button>
            </div>
          </div>

          <div className="space-y-2 max-h-[300px] overflow-y-auto">
            {alerts.length === 0 ? (
              <p className="text-xs text-center text-muted-foreground py-8">Nenhum alerta configurado.</p>
            ) : alerts.map((a) => {
              const DirIcon = a.direction === "up" ? ArrowUp : a.direction === "down" ? ArrowDown : ArrowUpDown;
              return (
                <div key={a.id} className={`flex items-center gap-3 p-3 rounded-lg border ${a.enabled ? "bg-muted/10" : "bg-muted/5 opacity-60"}`}>
                  <div className="h-8 w-8 rounded-lg bg-primary/10 flex items-center justify-center text-sm">
                    {a.asset_type === "crypto" ? "🪙" : "📊"}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-bold truncate">{a.asset_name}</p>
                    <p className="text-[10px] text-muted-foreground flex items-center gap-1">
                      <DirIcon className="h-3 w-3" /> {a.direction === "both" ? "Alta ou queda" : a.direction === "up" ? "Alta" : "Queda"} de ±{Number(a.threshold_percent).toFixed(2)}%
                    </p>
                  </div>
                  <Switch checked={a.enabled} onCheckedChange={(v) => toggle(a.id, v)} />
                  <Button size="sm" variant="ghost" className="h-8 w-8 p-0" onClick={() => remove(a.id)}>
                    <Trash2 className="h-3 w-3" />
                  </Button>
                </div>
              );
            })}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};
