import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { CalendarIcon, CreditCard } from "lucide-react";
import { cn } from "@/lib/utils";

interface SubscriptionPaymentModalProps {
  open: boolean;
  onClose: () => void;
  userId: string;
  userEmail: string;
  userName: string | null;
  onSuccess: () => void;
}

type PlanType = "monthly" | "annual";

const PLANS = {
  monthly: {
    name: "Mensal",
    amount: 11.90,
    days: 30,
  },
  annual: {
    name: "Anual",
    amount: 119.00,
    days: 365,
  },
};

export const SubscriptionPaymentModal = ({
  open,
  onClose,
  userId,
  userEmail,
  userName,
  onSuccess,
}: SubscriptionPaymentModalProps) => {
  const [paymentDate, setPaymentDate] = useState<Date>(new Date());
  const [paymentTime, setPaymentTime] = useState(format(new Date(), "HH:mm"));
  const [planType, setPlanType] = useState<PlanType>("monthly");
  const [customAmount, setCustomAmount] = useState("");
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(false);

  const selectedPlan = PLANS[planType];
  const amount = customAmount ? parseFloat(customAmount) : selectedPlan.amount;

  const handlePlanChange = (value: PlanType) => {
    setPlanType(value);
    setCustomAmount("");
  };

  const handleSubmit = async () => {
    setLoading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Usuário não autenticado");

      const expiresAt = new Date(paymentDate);
      expiresAt.setDate(expiresAt.getDate() + selectedPlan.days);

      // Insert subscription payment
      const { error: paymentError } = await supabase
        .from("subscription_payments")
        .insert({
          user_id: userId,
          amount: amount,
          payment_method: "pix",
          payment_date: format(paymentDate, "yyyy-MM-dd"),
          payment_time: paymentTime,
          expires_at: format(expiresAt, "yyyy-MM-dd"),
          confirmed_by: user.id,
          confirmed_at: new Date().toISOString(),
          notes: notes || `Plano ${selectedPlan.name} - ${userName || userEmail}`,
        });

      if (paymentError) throw paymentError;

      // Activate user
      const { error: profileError } = await supabase
        .from("profiles")
        .update({ authorized: true })
        .eq("user_id", userId);

      if (profileError) throw profileError;

      toast.success(`Pagamento do plano ${selectedPlan.name} confirmado!`);
      onSuccess();
      onClose();
    } catch (error) {
      console.error("Error confirming payment:", error);
      toast.error("Erro ao confirmar pagamento");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CreditCard className="w-5 h-5 text-primary" />
            Confirmar Pagamento de Assinatura
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <div className="p-3 bg-muted rounded-lg">
            <p className="text-sm font-medium">{userName || "Sem nome"}</p>
            <p className="text-xs text-muted-foreground">{userEmail}</p>
          </div>

          {/* Plan Selection */}
          <div className="space-y-2">
            <Label>Tipo de Plano</Label>
            <Select value={planType} onValueChange={(v) => handlePlanChange(v as PlanType)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="monthly">
                  <div className="flex items-center justify-between w-full">
                    <span>Mensal - R$ 11,90</span>
                    <span className="text-xs text-muted-foreground ml-2">(30 dias)</span>
                  </div>
                </SelectItem>
                <SelectItem value="annual">
                  <div className="flex items-center justify-between w-full">
                    <span>Anual - R$ 119,00</span>
                    <span className="text-xs text-green-600 ml-2">(365 dias - 2 meses grátis)</span>
                  </div>
                </SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Data do Pagamento</Label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className={cn(
                      "w-full justify-start text-left font-normal",
                      !paymentDate && "text-muted-foreground"
                    )}
                  >
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {paymentDate ? format(paymentDate, "dd/MM/yyyy", { locale: ptBR }) : "Selecione"}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0">
                  <Calendar
                    mode="single"
                    selected={paymentDate}
                    onSelect={(date) => date && setPaymentDate(date)}
                    locale={ptBR}
                  />
                </PopoverContent>
              </Popover>
            </div>

            <div className="space-y-2">
              <Label>Horário</Label>
              <Input
                type="time"
                value={paymentTime}
                onChange={(e) => setPaymentTime(e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label>Valor (R$)</Label>
            <Input
              type="number"
              step="0.01"
              placeholder={selectedPlan.amount.toFixed(2)}
              value={customAmount}
              onChange={(e) => setCustomAmount(e.target.value)}
            />
            <p className="text-xs text-muted-foreground">
              Deixe em branco para usar o valor padrão do plano
            </p>
          </div>

          <div className="space-y-2">
            <Label>Observações (opcional)</Label>
            <Input
              placeholder="Ex: Comprovante recebido via WhatsApp"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>

          <div className="p-3 bg-primary/10 rounded-lg text-sm">
            <p className="text-primary font-medium">Ao confirmar:</p>
            <ul className="text-muted-foreground mt-1 space-y-1">
              <li>• O pagamento de <strong>R$ {amount.toFixed(2)}</strong> será registrado</li>
              <li>• O usuário será ativado automaticamente</li>
              <li>• Assinatura válida por <strong>{selectedPlan.days} dias</strong></li>
            </ul>
          </div>

          <div className="flex gap-2">
            <Button variant="outline" onClick={onClose} className="flex-1">
              Cancelar
            </Button>
            <Button onClick={handleSubmit} disabled={loading} className="flex-1">
              {loading ? "Confirmando..." : "Confirmar Pagamento"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};
