import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Plus } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

const PRESETS = {
  acao: [
    { symbol: "PETR4", name: "Petrobras PN" },
    { symbol: "VALE3", name: "Vale ON" },
    { symbol: "ITUB4", name: "Itaú Unibanco PN" },
    { symbol: "BBDC4", name: "Bradesco PN" },
    { symbol: "BBAS3", name: "Banco do Brasil ON" },
    { symbol: "MGLU3", name: "Magazine Luiza" },
    { symbol: "WEGE3", name: "WEG ON" },
    { symbol: "ABEV3", name: "Ambev ON" },
    { symbol: "B3SA3", name: "B3 ON" },
    { symbol: "RENT3", name: "Localiza ON" },
  ],
  fii: [
    { symbol: "HGLG11", name: "CSHG Logística" },
    { symbol: "MXRF11", name: "Maxi Renda" },
    { symbol: "KNRI11", name: "Kinea Renda Imob." },
    { symbol: "XPML11", name: "XP Malls" },
    { symbol: "VISC11", name: "Vinci Shopping" },
  ],
  etf: [
    { symbol: "BOVA11", name: "iShares Ibovespa" },
    { symbol: "IVVB11", name: "S&P 500 BR" },
    { symbol: "SMAL11", name: "Small Caps" },
  ],
  cripto: [
    { symbol: "BTC", name: "Bitcoin" },
    { symbol: "ETH", name: "Ethereum" },
    { symbol: "SOL", name: "Solana" },
    { symbol: "BNB", name: "BNB" },
    { symbol: "XRP", name: "XRP" },
    { symbol: "ADA", name: "Cardano" },
    { symbol: "DOGE", name: "Dogecoin" },
  ],
  renda_fixa: [
    { symbol: "TESOURO-SELIC", name: "Tesouro Selic" },
    { symbol: "TESOURO-IPCA", name: "Tesouro IPCA+" },
    { symbol: "CDB-100", name: "CDB 100% CDI" },
  ],
};

export const AddAssetDialog = ({ portfolioId, onAdded }: { portfolioId: string; onAdded: () => void }) => {
  const [open, setOpen] = useState(false);
  const [assetType, setAssetType] = useState<keyof typeof PRESETS>("acao");
  const [symbol, setSymbol] = useState("");
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    if (!symbol || !name) return toast.error("Preencha símbolo e nome");
    setLoading(true);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { setLoading(false); return; }
    const { error } = await supabase.from("portfolio_assets").insert({
      portfolio_id: portfolioId,
      user_id: user.id,
      symbol: symbol.toUpperCase(),
      name,
      asset_type: assetType,
    });
    setLoading(false);
    if (error) return toast.error(error.message);
    toast.success("Ativo adicionado!");
    setOpen(false);
    setSymbol(""); setName("");
    onAdded();
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline" className="gap-2">
          <Plus className="h-4 w-4" /> Ativo
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>Adicionar Ativo</DialogTitle></DialogHeader>
        <div className="space-y-4">
          <div>
            <Label>Tipo</Label>
            <Select value={assetType} onValueChange={(v: any) => { setAssetType(v); setSymbol(""); setName(""); }}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="acao">Ação (B3)</SelectItem>
                <SelectItem value="fii">FII</SelectItem>
                <SelectItem value="etf">ETF</SelectItem>
                <SelectItem value="cripto">Criptomoeda</SelectItem>
                <SelectItem value="renda_fixa">Renda Fixa</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Ativos populares</Label>
            <Select onValueChange={(v) => {
              const p = PRESETS[assetType].find(x => x.symbol === v);
              if (p) { setSymbol(p.symbol); setName(p.name); }
            }}>
              <SelectTrigger><SelectValue placeholder="Escolha (opcional)" /></SelectTrigger>
              <SelectContent>
                {PRESETS[assetType].map(p => (
                  <SelectItem key={p.symbol} value={p.symbol}>{p.symbol} — {p.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Símbolo</Label>
            <Input value={symbol} onChange={e => setSymbol(e.target.value)} placeholder="Ex: PETR4" />
          </div>
          <div>
            <Label>Nome</Label>
            <Input value={name} onChange={e => setName(e.target.value)} placeholder="Ex: Petrobras" />
          </div>
          <Button onClick={submit} disabled={loading} className="w-full">
            {loading ? "Adicionando..." : "Adicionar"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};
