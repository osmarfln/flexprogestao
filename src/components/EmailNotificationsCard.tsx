import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Bell, Mail, Save, Send, Loader2 } from "lucide-react";
import { toast } from "sonner";

export const EmailNotificationsCard = () => {
  const [email, setEmail] = useState("");
  const [enabled, setEnabled] = useState(true);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);

  useEffect(() => {
    (async () => {
      const { data: u } = await supabase.auth.getUser();
      if (!u.user) return setLoading(false);
      const { data } = await supabase
        .from("profiles")
        .select("notification_email, email_alerts_enabled, email")
        .eq("user_id", u.user.id)
        .maybeSingle();
      setEmail((data as any)?.notification_email || (data as any)?.email || u.user.email || "");
      setEnabled((data as any)?.email_alerts_enabled !== false);
      setLoading(false);
    })();
  }, []);

  const save = async () => {
    setSaving(true);
    const { data: u } = await supabase.auth.getUser();
    const { error } = await supabase
      .from("profiles")
      .update({ notification_email: email || null, email_alerts_enabled: enabled })
      .eq("user_id", u.user!.id);
    setSaving(false);
    if (error) toast.error(error.message);
    else toast.success("Preferências de notificação salvas!");
  };

  const test = async () => {
    if (!email) return toast.error("Informe um e-mail primeiro");
    setTesting(true);
    try {
      const { error } = await supabase.functions.invoke("send-transactional-email", {
        body: {
          templateName: "financial-alert",
          recipientEmail: email,
          idempotencyKey: `test-${Date.now()}`,
          templateData: {
            assetName: "Bitcoin (Teste)",
            assetSymbol: "BTC",
            assetType: "crypto",
            variationPercent: 6.42,
            thresholdPercent: 5,
            direction: "up",
            price: 358210.55,
            message: "🚀 Alta de 6.42% (limite 5%) — este é um envio de teste.",
            appUrl: `${window.location.origin}/financial-center`,
          },
        },
      });
      if (error) throw error;
      toast.success("E-mail de teste enviado! Verifique sua caixa (e o spam).");
    } catch (e: any) {
      toast.error("Falha ao enviar teste: " + (e?.message || "erro"));
    } finally {
      setTesting(false);
    }
  };

  return (
    <Card className="bg-card/50 backdrop-blur-sm border-border shadow-sm">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Bell className="h-5 w-5 text-primary" />
          Notificações Financeiras por E-mail
        </CardTitle>
        <CardDescription>
          Receba um e-mail sempre que um índice ou cripto ultrapassar o limite configurado em Alertas de Mercado.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-center justify-between p-3 rounded-lg border bg-muted/20">
          <div>
            <p className="text-sm font-semibold">Receber alertas por e-mail</p>
            <p className="text-[11px] text-muted-foreground">Além da notificação no sino do app.</p>
          </div>
          <Switch checked={enabled} onCheckedChange={setEnabled} disabled={loading} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="notif-email" className="text-xs flex items-center gap-1">
            <Mail className="h-3 w-3" /> E-mail para notificações
          </Label>
          <Input
            id="notif-email"
            type="email"
            placeholder="voce@exemplo.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            disabled={loading}
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <Button onClick={save} disabled={saving || loading} size="sm" className="gap-2">
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            Salvar
          </Button>
          <Button onClick={test} disabled={testing || !email} size="sm" variant="outline" className="gap-2">
            {testing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            Enviar e-mail de teste
          </Button>
        </div>
        <p className="text-[10px] text-muted-foreground">
          Como o domínio de envio é novo (notify.flexprogestao.com), a entregabilidade melhora nas primeiras 2–4 semanas.
        </p>
      </CardContent>
    </Card>
  );
};
