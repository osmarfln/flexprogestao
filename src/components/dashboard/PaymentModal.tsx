import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Progress } from "@/components/ui/progress";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Transaction, Bank } from "@/pages/Dashboard";
import { AlertCircle } from "lucide-react";
import type { Tables } from "@/integrations/supabase/types";

interface PaymentModalProps {
  transaction: Transaction;
  banks: Bank[];
  onClose: () => void;
  onPaymentComplete: () => void;
}

const DAILY_LIMIT = 5000.0;

export const PaymentModal = ({
  transaction,
  banks,
  onClose,
  onPaymentComplete,
}: PaymentModalProps) => {
  const [bankId, setBankId] = useState("");
  const [agency, setAgency] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [paymentDate, setPaymentDate] = useState(new Date().toISOString().split("T")[0]);
  const [method, setMethod] = useState("Pix");
  const [isLoading, setIsLoading] = useState(false);
  const [dailySpent, setDailySpent] = useState(0);
  const [bancos, setBancos] = useState<Tables<"brazilian_banks">[]>([]);
  const [isLoadingBancos, setIsLoadingBancos] = useState(false);

  useEffect(() => {
    loadDailyLimit();
    loadBancos();
  }, []);

  const loadDailyLimit = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const today = new Date().toISOString().split("T")[0];
      const { data, error } = await supabase
        .from("daily_limits")
        .select("total_spent")
        .eq("user_id", user.id)
        .eq("date", today)
        .maybeSingle();

      if (error && error.code !== "PGRST116") throw error;
      setDailySpent(data?.total_spent || 0);
    } catch (error: any) {
      console.error("Erro ao carregar limite diário:", error);
    }
  };

  const loadBancos = async () => {
    setIsLoadingBancos(true);
    try {
      const { data, error } = await supabase
        .from("brazilian_banks")
        .select("*")
        .order("name");

      if (error) throw error;
      setBancos(data || []);
    } catch (error: any) {
      toast.error("Erro ao carregar bancos: " + error.message);
    } finally {
      setIsLoadingBancos(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    // Limite diário só se aplica a despesas
    if (transaction.tipo === "despesa") {
      const newTotal = dailySpent + Number(transaction.valor);
      
      if (newTotal > DAILY_LIMIT) {
        toast.error(`Limite diário excedido! Limite: R$ ${DAILY_LIMIT.toFixed(2)}`);
        return;
      }

      if (newTotal > DAILY_LIMIT * 0.8) {
        toast.warning(`Atenção: Você está próximo do limite diário (${((newTotal / DAILY_LIMIT) * 100).toFixed(0)}%)`);
      }
    }

    setIsLoading(true);

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Usuário não autenticado");

      // Atualizar transação
      const { error: transactionError } = await supabase
        .from("transactions")
        .update({
          status: "pago",
          bank_account_id: bankId,
          payment_date: paymentDate,
          method,
          agency,
          account_number: accountNumber,
        })
        .eq("id", transaction.id);

      if (transactionError) throw transactionError;

      // Atualizar limite diário apenas para despesas
      if (transaction.tipo === "despesa") {
        const newTotal = dailySpent + Number(transaction.valor);
        const today = new Date().toISOString().split("T")[0];
        const { error: limitError } = await supabase
          .from("daily_limits")
          .upsert({
            user_id: user.id,
            date: today,
            total_spent: newTotal,
            limit_amount: DAILY_LIMIT,
          }, {
            onConflict: "user_id,date"
          });

        if (limitError) throw limitError;
      }

      toast.success(transaction.tipo === "receita" ? "Recebimento registrado com sucesso!" : "Pagamento registrado com sucesso!");
      onPaymentComplete();
    } catch (error: any) {
      toast.error("Erro ao registrar: " + error.message);
    } finally {
      setIsLoading(false);
    }
  };

  const limitPercentage = ((dailySpent + Number(transaction.valor)) / DAILY_LIMIT) * 100;
  const isNearLimit = limitPercentage >= 80;
  const isOverLimit = limitPercentage > 100;

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[500px] w-[95vw] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-base md:text-lg">
            {transaction.tipo === "receita" ? "Registrar Recebimento" : "Registrar Pagamento"}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-3 md:space-y-4 mb-4">
          <div>
            <p className="text-sm text-muted-foreground mb-2">
              Transação: <span className="font-semibold text-foreground">{transaction.descricao}</span>
            </p>
            <p className="text-sm text-muted-foreground">
              Valor: <span className={`font-semibold ${transaction.tipo === "receita" ? "text-green-600" : "text-red-600"}`}>
                R$ {Number(transaction.valor).toFixed(2)}
              </span>
            </p>
          </div>

          {/* Mostrar limite diário apenas para despesas */}
          {transaction.tipo === "despesa" && (
            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Limite Diário</span>
                <span className={isOverLimit ? "text-destructive font-semibold" : isNearLimit ? "text-orange-500 font-semibold" : "text-muted-foreground"}>
                  R$ {(dailySpent + Number(transaction.valor)).toFixed(2)} / R$ {DAILY_LIMIT.toFixed(2)}
                </span>
              </div>
              <Progress value={Math.min(limitPercentage, 100)} className="h-2" />
              {isNearLimit && !isOverLimit && (
                <div className="flex items-center gap-2 text-sm text-orange-500">
                  <AlertCircle className="h-4 w-4" />
                  <span>Atenção: Próximo do limite diário</span>
                </div>
              )}
              {isOverLimit && (
                <div className="flex items-center gap-2 text-sm text-destructive">
                  <AlertCircle className="h-4 w-4" />
                  <span>Erro: Limite diário excedido</span>
                </div>
              )}
            </div>
          )}
        </div>

        <form onSubmit={handleSubmit} className="space-y-3 md:space-y-4">
          <div className="space-y-2">
            <Label>Banco/Cooperativa</Label>
            <Select value={bankId} onValueChange={setBankId} required>
              <SelectTrigger>
                <SelectValue placeholder={isLoadingBancos ? "Carregando..." : "Selecione um banco"} />
              </SelectTrigger>
              <SelectContent className="max-h-[300px]">
                {bancos.map((banco) => (
                  <SelectItem key={banco.id} value={banco.id}>
                    {banco.code ? `${banco.code} - ` : ""}{banco.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label>Método de Pagamento</Label>
            <Select value={method} onValueChange={setMethod}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="Pix">Pix</SelectItem>
                <SelectItem value="TED">TED</SelectItem>
                <SelectItem value="DOC">DOC</SelectItem>
                <SelectItem value="Boleto">Boleto</SelectItem>
                <SelectItem value="Cartão">Cartão</SelectItem>
                <SelectItem value="Dinheiro">Dinheiro</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Agência</Label>
              <Input
                value={agency}
                onChange={(e) => setAgency(e.target.value)}
                placeholder="0000"
              />
            </div>
            <div className="space-y-2">
              <Label>Conta</Label>
              <Input
                value={accountNumber}
                onChange={(e) => setAccountNumber(e.target.value)}
                placeholder="00000-0"
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label>Data {transaction.tipo === "receita" ? "do Recebimento" : "do Pagamento"}</Label>
            <Input
              type="date"
              value={paymentDate}
              onChange={(e) => setPaymentDate(e.target.value)}
              required
            />
          </div>

          <div className="flex gap-2">
            <Button type="button" variant="outline" onClick={onClose} className="flex-1">
              Cancelar
            </Button>
            <Button 
              type="submit" 
              disabled={isLoading || (transaction.tipo === "despesa" && isOverLimit)} 
              className="flex-1"
            >
              {isLoading ? "Registrando..." : transaction.tipo === "receita" ? "Confirmar Recebimento" : "Confirmar Pagamento"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
};