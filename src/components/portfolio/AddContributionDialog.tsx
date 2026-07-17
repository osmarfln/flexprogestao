import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export const AddContributionDialog = ({
  assetId,
  assetSymbol,
  suggestedPrice,
  onAdded,
  trigger,
}: {
  assetId: string;
  assetSymbol: string;
  suggestedPrice?: number;
  onAdded: () => void;
  trigger: React.ReactNode;
}) => {
  const [open, setOpen] = useState(false);
  const [operation, setOperation] = useState<"compra" | "venda">("compra");
  const [quantity, setQuantity] = useState("");
  const [price, setPrice] = useState("");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    const q = parseFloat(quantity);
    const p = parseFloat(price);
    if (!q || !p) return toast.error("Preencha quantidade e preço");
    setLoading(true);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { setLoading(false); return; }
    const { error } = await supabase.from("portfolio_contributions").insert({
      asset_id: assetId, user_id: user.id, operation, quantity: q, price: p, date,
    });
    setLoading(false);
    if (error) return toast.error(error.message);
    toast.success(`${operation === "compra" ? "Aporte" : "Venda"} registrado!`);
    setOpen(false);
    setQuantity(""); setPrice("");
    onAdded();
  };

  return (
    <Dialog open={open} onOpenChange={(o) => {
      setOpen(o);
      if (o && suggestedPrice) setPrice(suggestedPrice.toFixed(2));
    }}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>Registrar operação — {assetSymbol}</DialogTitle></DialogHeader>
        <div className="space-y-4">
          <div>
            <Label>Operação</Label>
            <Select value={operation} onValueChange={(v: any) => setOperation(v)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="compra">Compra (aporte)</SelectItem>
                <SelectItem value="venda">Venda</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Quantidade</Label>
            <Input type="number" step="any" value={quantity} onChange={e => setQuantity(e.target.value)} />
          </div>
          <div>
            <Label>Preço unitário (R$)</Label>
            <Input type="number" step="any" value={price} onChange={e => setPrice(e.target.value)} />
            {suggestedPrice && <p className="text-xs text-muted-foreground mt-1">Cotação atual: R$ {suggestedPrice.toFixed(2)}</p>}
          </div>
          <div>
            <Label>Data</Label>
            <Input type="date" value={date} onChange={e => setDate(e.target.value)} />
          </div>
          <Button onClick={submit} disabled={loading} className="w-full">
            {loading ? "Salvando..." : "Salvar"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};
