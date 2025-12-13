import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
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
  const [amount, setAmount] = useState("14.90");
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async () => {
    setLoading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Usuário não autenticado");

      const expiresAt = new Date(paymentDate);
      expiresAt.setDate(expiresAt.getDate() + 30);

      // Insert subscription payment
      const { error: paymentError } = await supabase
        .from("subscription_payments")
        .insert({
          user_id: userId,
          amount: parseFloat(amount),
          payment_method: "pix",
          payment_date: format(paymentDate, "yyyy-MM-dd"),
          payment_time: paymentTime,
          expires_at: format(expiresAt, "yyyy-MM-dd"),
          confirmed_by: user.id,
          confirmed_at: new Date().toISOString(),
          notes: notes || null,
        });

      if (paymentError) throw paymentError;

      // Activate user
      const { error: profileError } = await supabase
        .from("profiles")
        .update({ authorized: true })
        .eq("user_id", userId);

      if (profileError) throw profileError;

      toast.success("Pagamento confirmado e usuário ativado!");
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
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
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
              <li>• O pagamento será registrado</li>
              <li>• O usuário será ativado automaticamente</li>
              <li>• Assinatura válida por 30 dias</li>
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
