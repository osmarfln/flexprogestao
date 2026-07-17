import { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { toast } from "sonner";
import {
  ArrowLeft, Plus, Wallet, TrendingUp, TrendingDown, Trash2, RefreshCw,
  PieChart as PieIcon, Coins, Building2, DollarSign, Layers,
} from "lucide-react";
import { AddAssetDialog } from "@/components/portfolio/AddAssetDialog";
import { AddContributionDialog } from "@/components/portfolio/AddContributionDialog";
import { ProjectionSimulator } from "@/components/portfolio/ProjectionSimulator";
import { calculateTax, AssetType } from "@/utils/taxCalculator";
import { PieChart, Pie, Cell, ResponsiveContainer, Legend, Tooltip } from "recharts";
import { Footer } from "@/components/Footer";

interface Portfolio { id: string; name: string; description: string | null; }
interface Asset {
  id: string; portfolio_id: string; symbol: string; name: string; asset_type: AssetType;
}
interface Contribution {
  id: string; asset_id: string; operation: "compra" | "venda"; quantity: number; price: number; date: string;
}
interface Quote { price: number; change24h: number; previousClose: number; dayHigh: number; dayLow: number; }

const TYPE_LABEL: Record<AssetType, string> = {
  acao: "Ação", fii: "FII", etf: "ETF", cripto: "Cripto", renda_fixa: "Renda Fixa",
};
const TYPE_COLOR: Record<AssetType, string> = {
  acao: "hsl(217 91% 60%)",
  fii: "hsl(142 71% 45%)",
  etf: "hsl(43 96% 56%)",
  cripto: "hsl(25 95% 53%)",
  renda_fixa: "hsl(280 60% 60%)",
};

const ALERT_THRESHOLDS: Record<AssetType, number> = {
  acao: 5, fii: 3, etf: 4, cripto: 10, renda_fixa: 100,
};

const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const pct = (v: number) => `${v >= 0 ? "+" : ""}${v.toFixed(2)}%`;

const PortfolioSimulator = () => {
  const navigate = useNavigate();
  const [portfolios, setPortfolios] = useState<Portfolio[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [assets, setAssets] = useState<Asset[]>([]);
  const [contribs, setContribs] = useState<Contribution[]>([]);
  const [quotes, setQuotes] = useState<Record<string, Quote>>({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [newName, setNewName] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [manualPrices, setManualPrices] = useState<Record<string, string>>({});

  const selected = portfolios.find(p => p.id === selectedId);

  const loadPortfolios = async () => {
    const { data } = await supabase.from("portfolios").select("*").order("created_at");
    setPortfolios(data || []);
    if (data?.length && !selectedId) setSelectedId(data[0].id);
    setLoading(false);
  };

  const loadAssets = async (pid: string) => {
    const { data: a } = await supabase.from("portfolio_assets").select("*").eq("portfolio_id", pid);
    setAssets((a as Asset[]) || []);
    const ids = (a || []).map(x => x.id);
    if (ids.length) {
      const { data: c } = await supabase.from("portfolio_contributions").select("*").in("asset_id", ids).order("date");
      setContribs((c as Contribution[]) || []);
    } else setContribs([]);
  };

  const loadQuotes = async (list: Asset[]) => {
    const priced = list.filter(a => a.asset_type !== "renda_fixa");
    if (!priced.length) return;
    setRefreshing(true);
    try {
      const { data, error } = await supabase.functions.invoke("asset-quotes", {
        body: { assets: priced.map(a => ({ symbol: a.symbol, type: a.asset_type })) },
      });
      if (error) throw error;
      const q = (data?.quotes || {}) as Record<string, Quote>;
      setQuotes(q);
      // Verificar alertas de variação 24h
      await checkVariationAlerts(list, q);
    } catch (e: any) {
      toast.error("Erro ao buscar cotações");
    } finally { setRefreshing(false); }
  };

  const checkVariationAlerts = async (list: Asset[], q: Record<string, Quote>) => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    const sixHoursAgo = new Date(Date.now() - 12 * 3600 * 1000).toISOString();
    const { data: recent } = await supabase
      .from("financial_notifications" as any)
      .select("message, created_at")
      .eq("user_id", user.id)
      .gte("created_at", sixHoursAgo);
    const recentMsgs = new Set((recent || []).map((r: any) => r.message));

    for (const a of list) {
      const quote = q[a.symbol];
      if (!quote) continue;
      const threshold = ALERT_THRESHOLDS[a.asset_type];
      if (Math.abs(quote.change24h) < threshold) continue;
      const direction = quote.change24h > 0 ? "alta" : "queda";
      const msg = `${a.symbol} teve ${direction} de ${pct(quote.change24h)} em 24h (limite ${threshold}%)`;
      if (recentMsgs.has(msg)) continue;
      await supabase.from("financial_notifications" as any).insert({
        user_id: user.id,
        asset_symbol: a.symbol,
        asset_name: a.name,
        title: `Alerta 24h — ${a.symbol}`,
        message: msg,
        variation: quote.change24h,
      });
    }
  };

  useEffect(() => { loadPortfolios(); }, []);
  useEffect(() => { if (selectedId) loadAssets(selectedId); }, [selectedId]);
  useEffect(() => { if (assets.length) loadQuotes(assets); }, [assets]);

  const createPortfolio = async () => {
    if (!newName.trim()) return toast.error("Nome obrigatório");
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    const { data, error } = await supabase.from("portfolios")
      .insert({ user_id: user.id, name: newName, description: newDesc })
      .select().single();
    if (error) return toast.error(error.message);
    toast.success("Carteira criada!");
    setNewName(""); setNewDesc("");
    setPortfolios(prev => [...prev, data as Portfolio]);
    setSelectedId(data.id);
  };

  const deletePortfolio = async (id: string) => {
    await supabase.from("portfolios").delete().eq("id", id);
    toast.success("Carteira removida");
    const rest = portfolios.filter(p => p.id !== id);
    setPortfolios(rest);
    setSelectedId(rest[0]?.id || null);
  };

  const deleteAsset = async (id: string) => {
    await supabase.from("portfolio_assets").delete().eq("id", id);
    toast.success("Ativo removido");
    if (selectedId) loadAssets(selectedId);
  };

  // === Cálculos por ativo ===
  const assetSummaries = useMemo(() => {
    return assets.map(asset => {
      const ops = contribs.filter(c => c.asset_id === asset.id);
      let qty = 0, invested = 0, sold = 0;
      for (const o of ops) {
        if (o.operation === "compra") { qty += Number(o.quantity); invested += Number(o.quantity) * Number(o.price); }
        else { qty -= Number(o.quantity); sold += Number(o.quantity) * Number(o.price); }
      }
      const avgPrice = qty > 0 ? invested / (invested / (invested / Math.max(qty, 0.0001))) : 0;
      const avgCost = qty > 0 ? invested / (ops.filter(o => o.operation === "compra").reduce((s, o) => s + Number(o.quantity), 0) || 1) : 0;
      const currentPrice = asset.asset_type === "renda_fixa"
        ? parseFloat(manualPrices[asset.id] || String(avgCost)) || avgCost
        : quotes[asset.symbol]?.price || 0;
      const currentValue = qty * currentPrice;
      const grossProfit = currentValue + sold - invested;
      const tax = calculateTax(asset.asset_type, grossProfit);
      const change24h = quotes[asset.symbol]?.change24h || 0;
      return {
        asset, qty, invested, currentPrice, currentValue, grossProfit, tax, change24h, avgCost,
      };
    });
  }, [assets, contribs, quotes, manualPrices]);

  const totals = useMemo(() => {
    const invested = assetSummaries.reduce((s, a) => s + a.invested, 0);
    const current = assetSummaries.reduce((s, a) => s + a.currentValue, 0);
    const gross = current - invested;
    const netTaxTotal = assetSummaries.reduce((s, a) => s + (a.tax.taxAmount > 0 ? a.tax.taxAmount : 0), 0);
    const net = gross - netTaxTotal;
    return { invested, current, gross, net, tax: netTaxTotal, pctGross: invested ? (gross/invested)*100 : 0 };
  }, [assetSummaries]);

  const composition = useMemo(() => {
    const byType: Record<string, number> = {};
    for (const s of assetSummaries) {
      byType[s.asset.asset_type] = (byType[s.asset.asset_type] || 0) + s.currentValue;
    }
    return Object.entries(byType)
      .filter(([, v]) => v > 0)
      .map(([type, value]) => ({
        name: TYPE_LABEL[type as AssetType],
        value,
        color: TYPE_COLOR[type as AssetType],
      }));
  }, [assetSummaries]);

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-card/60 backdrop-blur sticky top-0 z-10">
        <div className="container flex items-center justify-between h-14">
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="sm" onClick={() => navigate("/")}>
              <ArrowLeft className="h-4 w-4 mr-1" /> Voltar
            </Button>
            <h1 className="flex items-center gap-2 text-lg font-semibold">
              <Wallet className="h-5 w-5 text-primary" /> Simulador de Carteira
            </h1>
          </div>
          {selected && (
            <Button size="sm" variant="outline" onClick={() => loadQuotes(assets)} disabled={refreshing}>
              <RefreshCw className={`h-4 w-4 mr-1 ${refreshing ? "animate-spin" : ""}`} /> Atualizar
            </Button>
          )}
        </div>
      </header>

      <main className="container py-6 space-y-6">
        {/* Lista de carteiras */}
        <div className="flex flex-wrap items-center gap-2">
          {portfolios.map(p => (
            <Button
              key={p.id}
              variant={p.id === selectedId ? "default" : "outline"}
              size="sm"
              onClick={() => setSelectedId(p.id)}
            >
              <Wallet className="h-4 w-4 mr-1" /> {p.name}
            </Button>
          ))}
          <Dialog>
            <DialogTrigger asChild>
              <Button size="sm" variant="outline"><Plus className="h-4 w-4 mr-1" /> Nova carteira</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>Nova Carteira</DialogTitle></DialogHeader>
              <div className="space-y-3">
                <div>
                  <Label>Nome</Label>
                  <Input value={newName} onChange={e => setNewName(e.target.value)} placeholder="Ex: Ações BR" />
                </div>
                <div>
                  <Label>Descrição</Label>
                  <Input value={newDesc} onChange={e => setNewDesc(e.target.value)} placeholder="Opcional" />
                </div>
                <Button onClick={createPortfolio} className="w-full">Criar</Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>

        {loading && <p className="text-center py-10 text-muted-foreground">Carregando...</p>}

        {!loading && !portfolios.length && (
          <Card>
            <CardContent className="text-center py-16">
              <Wallet className="h-16 w-16 mx-auto mb-4 text-muted-foreground" />
              <h2 className="text-xl font-bold mb-2">Crie sua primeira carteira</h2>
              <p className="text-muted-foreground mb-4">
                Simule aportes em ações, FIIs, ETFs, cripto e renda fixa com preços reais e projeção de rentabilidade líquida.
              </p>
            </CardContent>
          </Card>
        )}

        {selected && (
          <>
            {/* KPIs */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <Card className="relative overflow-hidden border-primary/40">
                <div className="absolute inset-0 bg-gradient-to-br from-primary/10 to-transparent" />
                <CardContent className="p-4 relative">
                  <p className="text-xs text-muted-foreground">Investido</p>
                  <p className="text-2xl font-bold">{brl(totals.invested)}</p>
                </CardContent>
              </Card>
              <Card className="relative overflow-hidden border-blue-500/40">
                <div className="absolute inset-0 bg-gradient-to-br from-blue-500/10 to-transparent" />
                <CardContent className="p-4 relative">
                  <p className="text-xs text-muted-foreground">Patrimônio atual</p>
                  <p className="text-2xl font-bold">{brl(totals.current)}</p>
                </CardContent>
              </Card>
              <Card className={`relative overflow-hidden ${totals.gross >= 0 ? "border-emerald-500/40" : "border-red-500/40"}`}>
                <div className={`absolute inset-0 bg-gradient-to-br ${totals.gross >= 0 ? "from-emerald-500/10" : "from-red-500/10"} to-transparent`} />
                <CardContent className="p-4 relative">
                  <p className="text-xs text-muted-foreground">Resultado bruto</p>
                  <p className={`text-2xl font-bold ${totals.gross >= 0 ? "text-emerald-500" : "text-red-500"}`}>
                    {brl(totals.gross)}
                  </p>
                  <p className="text-xs mt-1">{pct(totals.pctGross)}</p>
                </CardContent>
              </Card>
              <Card className="relative overflow-hidden border-amber-500/40">
                <div className="absolute inset-0 bg-gradient-to-br from-amber-500/10 to-transparent" />
                <CardContent className="p-4 relative">
                  <p className="text-xs text-muted-foreground">Líquido após IR</p>
                  <p className={`text-2xl font-bold ${totals.net >= 0 ? "text-emerald-500" : "text-red-500"}`}>{brl(totals.net)}</p>
                  <p className="text-xs mt-1 text-amber-500">IR estimado: {brl(totals.tax)}</p>
                </CardContent>
              </Card>
            </div>

            <Tabs defaultValue="assets" className="space-y-4">
              <TabsList>
                <TabsTrigger value="assets"><Coins className="h-4 w-4 mr-1" /> Ativos</TabsTrigger>
                <TabsTrigger value="composition"><PieIcon className="h-4 w-4 mr-1" /> Composição</TabsTrigger>
                <TabsTrigger value="projection"><TrendingUp className="h-4 w-4 mr-1" /> Projeção</TabsTrigger>
                <TabsTrigger value="config"><Layers className="h-4 w-4 mr-1" /> Config</TabsTrigger>
              </TabsList>

              <TabsContent value="assets" className="space-y-4">
                <div className="flex items-center justify-between">
                  <p className="text-sm text-muted-foreground">
                    {assets.length} ativos · Alertas ativos: Ações ±{ALERT_THRESHOLDS.acao}%, FIIs ±{ALERT_THRESHOLDS.fii}%, ETFs ±{ALERT_THRESHOLDS.etf}%, Cripto ±{ALERT_THRESHOLDS.cripto}%
                  </p>
                  <AddAssetDialog portfolioId={selected.id} onAdded={() => loadAssets(selected.id)} />
                </div>

                {!assets.length && (
                  <Card><CardContent className="text-center py-12 text-muted-foreground">
                    Nenhum ativo. Adicione o primeiro para começar a simular.
                  </CardContent></Card>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {assetSummaries.map(s => {
                    const isUp = s.grossProfit >= 0;
                    return (
                      <Card key={s.asset.id} className="relative overflow-hidden">
                        <CardContent className="p-4 space-y-3">
                          <div className="flex items-start justify-between">
                            <div>
                              <div className="flex items-center gap-2">
                                <Badge style={{ background: TYPE_COLOR[s.asset.asset_type] + "33", color: TYPE_COLOR[s.asset.asset_type], border: "none" }}>
                                  {TYPE_LABEL[s.asset.asset_type]}
                                </Badge>
                                <span className="font-bold">{s.asset.symbol}</span>
                              </div>
                              <p className="text-xs text-muted-foreground mt-1">{s.asset.name}</p>
                            </div>
                            <div className="flex items-center gap-1">
                              {quotes[s.asset.symbol] && (
                                <Badge variant={s.change24h >= 0 ? "default" : "destructive"}>
                                  {s.change24h >= 0 ? <TrendingUp className="h-3 w-3 mr-1" /> : <TrendingDown className="h-3 w-3 mr-1" />}
                                  {pct(s.change24h)}
                                </Badge>
                              )}
                              <AlertDialog>
                                <AlertDialogTrigger asChild>
                                  <Button size="sm" variant="ghost"><Trash2 className="h-3.5 w-3.5" /></Button>
                                </AlertDialogTrigger>
                                <AlertDialogContent>
                                  <AlertDialogHeader>
                                    <AlertDialogTitle>Remover {s.asset.symbol}?</AlertDialogTitle>
                                    <AlertDialogDescription>Todos os aportes serão apagados.</AlertDialogDescription>
                                  </AlertDialogHeader>
                                  <AlertDialogFooter>
                                    <AlertDialogCancel>Cancelar</AlertDialogCancel>
                                    <AlertDialogAction onClick={() => deleteAsset(s.asset.id)}>Remover</AlertDialogAction>
                                  </AlertDialogFooter>
                                </AlertDialogContent>
                              </AlertDialog>
                            </div>
                          </div>

                          {s.asset.asset_type === "renda_fixa" && (
                            <div>
                              <Label className="text-xs">Preço/valor atual manual (R$)</Label>
                              <Input
                                type="number" step="any"
                                value={manualPrices[s.asset.id] || ""}
                                onChange={e => setManualPrices(p => ({ ...p, [s.asset.id]: e.target.value }))}
                                placeholder={String(s.avgCost.toFixed(2))}
                              />
                            </div>
                          )}

                          <div className="grid grid-cols-2 gap-2 text-sm">
                            <div><span className="text-muted-foreground">Qtde:</span> <strong>{s.qty.toLocaleString("pt-BR", { maximumFractionDigits: 6 })}</strong></div>
                            <div><span className="text-muted-foreground">Preço:</span> <strong>{brl(s.currentPrice)}</strong></div>
                            <div><span className="text-muted-foreground">Investido:</span> <strong>{brl(s.invested)}</strong></div>
                            <div><span className="text-muted-foreground">Atual:</span> <strong>{brl(s.currentValue)}</strong></div>
                            <div className="col-span-2 pt-2 border-t">
                              <div className="flex justify-between">
                                <span className="text-muted-foreground">Bruto:</span>
                                <strong className={isUp ? "text-emerald-500" : "text-red-500"}>{brl(s.grossProfit)}</strong>
                              </div>
                              <div className="flex justify-between text-xs mt-1">
                                <span className="text-amber-500">IR ({(s.tax.taxRate*100).toFixed(0)}%):</span>
                                <span>{brl(s.tax.taxAmount)}</span>
                              </div>
                              <div className="flex justify-between mt-1 font-semibold">
                                <span>Líquido:</span>
                                <span className={s.tax.netProfit >= 0 ? "text-emerald-500" : "text-red-500"}>{brl(s.tax.netProfit)}</span>
                              </div>
                              <p className="text-[10px] text-muted-foreground mt-1">{s.tax.note}</p>
                            </div>
                          </div>

                          <AddContributionDialog
                            assetId={s.asset.id}
                            assetSymbol={s.asset.symbol}
                            suggestedPrice={s.currentPrice || undefined}
                            onAdded={() => loadAssets(selected.id)}
                            trigger={<Button size="sm" variant="secondary" className="w-full"><Plus className="h-3.5 w-3.5 mr-1" /> Registrar operação</Button>}
                          />

                          {/* Histórico */}
                          {contribs.filter(c => c.asset_id === s.asset.id).length > 0 && (
                            <details className="text-xs">
                              <summary className="cursor-pointer text-muted-foreground">Ver histórico ({contribs.filter(c => c.asset_id === s.asset.id).length})</summary>
                              <div className="mt-2 space-y-1">
                                {contribs.filter(c => c.asset_id === s.asset.id).map(c => (
                                  <div key={c.id} className="flex justify-between border-t py-1">
                                    <span>{new Date(c.date).toLocaleDateString("pt-BR")} · {c.operation}</span>
                                    <span>{c.quantity} × {brl(c.price)}</span>
                                  </div>
                                ))}
                              </div>
                            </details>
                          )}
                        </CardContent>
                      </Card>
                    );
                  })}
                </div>
              </TabsContent>

              <TabsContent value="composition">
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2"><PieIcon className="h-5 w-5" /> Composição da Carteira</CardTitle>
                    <CardDescription>Distribuição do patrimônio atual por tipo de ativo</CardDescription>
                  </CardHeader>
                  <CardContent>
                    {composition.length === 0 ? (
                      <p className="text-center py-8 text-muted-foreground">Adicione ativos com aportes para ver a composição.</p>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="h-64">
                          <ResponsiveContainer width="100%" height="100%">
                            <PieChart>
                              <Pie data={composition} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={90} label={(e) => `${((e.value/totals.current)*100).toFixed(1)}%`}>
                                {composition.map((entry, i) => <Cell key={i} fill={entry.color} />)}
                              </Pie>
                              <Tooltip formatter={(v: number) => brl(v)} contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }} />
                            </PieChart>
                          </ResponsiveContainer>
                        </div>
                        <div className="space-y-2">
                          {composition.map((c) => (
                            <div key={c.name} className="flex items-center justify-between p-2 rounded border">
                              <div className="flex items-center gap-2">
                                <div className="w-3 h-3 rounded" style={{ background: c.color }} />
                                <span>{c.name}</span>
                              </div>
                              <div className="text-right">
                                <div className="font-semibold">{brl(c.value)}</div>
                                <div className="text-xs text-muted-foreground">{((c.value/totals.current)*100).toFixed(1)}%</div>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </CardContent>
                </Card>
              </TabsContent>

              <TabsContent value="projection">
                <ProjectionSimulator initialValue={totals.current || 1000} />
              </TabsContent>

              <TabsContent value="config">
                <Card>
                  <CardHeader><CardTitle>Configurações da Carteira</CardTitle></CardHeader>
                  <CardContent className="space-y-4">
                    <div>
                      <Label>Nome</Label>
                      <p className="text-lg font-semibold">{selected.name}</p>
                    </div>
                    {selected.description && (<div><Label>Descrição</Label><p>{selected.description}</p></div>)}
                    <div className="rounded-md bg-muted/30 p-3 text-sm space-y-1">
                      <p className="font-semibold flex items-center gap-2"><Building2 className="h-4 w-4" /> Alertas de variação 24h</p>
                      <p className="text-xs text-muted-foreground">
                        Notificações são disparadas automaticamente ao atualizar cotações se a variação em 24h ultrapassar:
                      </p>
                      <ul className="text-xs list-disc pl-5">
                        <li>Ações: ±{ALERT_THRESHOLDS.acao}%</li>
                        <li>FIIs: ±{ALERT_THRESHOLDS.fii}%</li>
                        <li>ETFs: ±{ALERT_THRESHOLDS.etf}%</li>
                        <li>Cripto: ±{ALERT_THRESHOLDS.cripto}%</li>
                      </ul>
                    </div>
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button variant="destructive" size="sm"><Trash2 className="h-4 w-4 mr-1" /> Excluir carteira</Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle>Excluir "{selected.name}"?</AlertDialogTitle>
                          <AlertDialogDescription>Todos os ativos e aportes serão removidos.</AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Cancelar</AlertDialogCancel>
                          <AlertDialogAction onClick={() => deletePortfolio(selected.id)}>Excluir</AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  </CardContent>
                </Card>
              </TabsContent>
            </Tabs>
          </>
        )}

        <div className="text-xs text-muted-foreground text-center">
          💡 Simulação educativa. Cálculos de IR são estimativas. Consulte um contador para operações reais.
        </div>
      </main>
      <Footer />
    </div>
  );
};

export default PortfolioSimulator;
