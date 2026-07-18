import { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ArrowLeft, Calculator, TrendingUp, TrendingDown, Loader2, RefreshCw, Bitcoin, DollarSign, BarChart2, ArrowRightLeft, Clock, ExternalLink, Activity } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Footer } from "@/components/Footer";
import { Area, AreaChart, ResponsiveContainer, Tooltip as ReTooltip, XAxis, YAxis, CartesianGrid } from "recharts";
import { PriceAlertsManager } from "@/components/PriceAlertsManager";

interface CurrencyRates {
  USD: number; EUR: number; GBP: number; JPY: number;
  CAD: number; AUD: number; CHF: number; ARS: number;
  MXN: number; CNY: number; BTC: number; ETH: number;
  SOL?: number; BNB?: number; XRP?: number; ADA?: number; DOGE?: number;
  [key: string]: number | undefined;
}

interface HistoryPoint { t: number; v: number; }
interface IndexData { value: number; change: number; previousClose?: number; dayHigh?: number; dayLow?: number; name?: string; desc?: string; history?: HistoryPoint[]; }
interface CryptoDetail { high24h: number; low24h: number; marketCap: number; volume24h: number; }
interface BitcoinData {
  price: number; change1h: number; change24h: number; change7d: number; change30d: number;
  high24h: number; low24h: number; ath: number; atl: number;
  marketCap: number; volume24h: number; circulatingSupply: number; maxSupply: number;
  marketCapRank: number; history: HistoryPoint[];
}

const CURRENCIES = [
  { code: "BRL", name: "Real Brasileiro", flag: "🇧🇷" },
  { code: "USD", name: "Dólar Americano", flag: "🇺🇸" },
  { code: "EUR", name: "Euro", flag: "🇪🇺" },
  { code: "GBP", name: "Libra Esterlina", flag: "🇬🇧" },
  { code: "JPY", name: "Iene Japonês", flag: "🇯🇵" },
  { code: "CAD", name: "Dólar Canadense", flag: "🇨🇦" },
  { code: "AUD", name: "Dólar Australiano", flag: "🇦🇺" },
  { code: "CHF", name: "Franco Suíço", flag: "🇨🇭" },
  { code: "ARS", name: "Peso Argentino", flag: "🇦🇷" },
  { code: "MXN", name: "Peso Mexicano", flag: "🇲🇽" },
  { code: "CNY", name: "Yuan Chinês", flag: "🇨🇳" },
  { code: "BTC", name: "Bitcoin", flag: "₿" },
  { code: "ETH", name: "Ethereum", flag: "Ξ" },
  { code: "SOL", name: "Solana", flag: "◎" },
  { code: "BNB", name: "BNB", flag: "🟡" },
  { code: "XRP", name: "Ripple", flag: "✕" },
];

const FIAT_CARDS = [
  { code: "USD", label: "Dólar", flag: "🇺🇸" },
  { code: "EUR", label: "Euro", flag: "🇪🇺" },
  { code: "GBP", label: "Libra", flag: "🇬🇧" },
  { code: "JPY", label: "Iene", flag: "🇯🇵" },
  { code: "CAD", label: "Dólar CA", flag: "🇨🇦" },
  { code: "AUD", label: "Dólar AU", flag: "🇦🇺" },
  { code: "CHF", label: "Franco CH", flag: "🇨🇭" },
  { code: "ARS", label: "Peso AR", flag: "🇦🇷" },
  { code: "MXN", label: "Peso MX", flag: "🇲🇽" },
  { code: "CNY", label: "Yuan CN", flag: "🇨🇳" },
];

const CRYPTO_CARDS = [
  { code: "BTC", label: "Bitcoin", icon: "₿" },
  { code: "ETH", label: "Ethereum", icon: "Ξ" },
  { code: "SOL", label: "Solana", icon: "◎" },
  { code: "BNB", label: "BNB", icon: "🟡" },
  { code: "XRP", label: "Ripple", icon: "✕" },
  { code: "ADA", label: "Cardano", icon: "₳" },
  { code: "DOGE", label: "Dogecoin", icon: "Ð" },
];

const FinancialCenter = () => {
  const navigate = useNavigate();
  const [rates, setRates] = useState<CurrencyRates | null>(null);
  const [cryptoChanges, setCryptoChanges] = useState<Record<string, number>>({});
  const [cryptoDetails, setCryptoDetails] = useState<Record<string, CryptoDetail>>({});
  const [indices, setIndices] = useState<Record<string, IndexData>>({});
  const [bitcoin, setBitcoin] = useState<BitcoinData | null>(null);
  const [isLoadingRates, setIsLoadingRates] = useState(true);
  const [lastUpdate, setLastUpdate] = useState("");
  const [referenceDate, setReferenceDate] = useState("");
  const [source, setSource] = useState("");

  const [calcDisplay, setCalcDisplay] = useState("0");
  const [calcPrevValue, setCalcPrevValue] = useState<number | null>(null);
  const [calcOperation, setCalcOperation] = useState<string | null>(null);
  const [calcHasDecimal, setCalcHasDecimal] = useState(false);

  const [amount, setAmount] = useState("1");
  const [fromCurrency, setFromCurrency] = useState("USD");
  const [toCurrency, setToCurrency] = useState("BRL");
  const [convertedValue, setConvertedValue] = useState<number | null>(null);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [refreshInterval, setRefreshInterval] = useState(60); // segundos

  const alertAssets = useMemo(() => {
    const indexList = Object.entries(indices).map(([symbol, info]: any) => ({
      symbol,
      name: info?.name || symbol,
      type: "index" as const,
    }));
    const cryptoList = CRYPTO_CARDS.map((c) => ({ symbol: c.code, name: c.label, type: "crypto" as const }));
    return [...indexList, ...cryptoList];
  }, [indices]);

  useEffect(() => {
    loadCurrencyRates(true);
  }, []);

  useEffect(() => {
    if (!autoRefresh) return;
    const id = setInterval(() => loadCurrencyRates(false), refreshInterval * 1000);
    return () => clearInterval(id);
  }, [autoRefresh, refreshInterval]);

  useEffect(() => {
    if (rates && amount) convertCurrency();
  }, [amount, fromCurrency, toCurrency, rates]);

  const loadCurrencyRates = async (showToast = true) => {
    if (showToast) setIsLoadingRates(true);
    try {
      const { data, error } = await supabase.functions.invoke("currency-rates");
      if (error) { if (showToast) toast.error(`Erro: ${error.message}`); return; }
      if (!data?.rates) { if (showToast) toast.error("Resposta inválida"); return; }
      setRates(data.rates);
      setCryptoChanges(data.cryptoChanges || {});
      setCryptoDetails(data.cryptoDetails || {});
      setIndices(data.indices || {});
      setBitcoin(data.bitcoin || null);
      setLastUpdate(new Date(data.timestamp).toLocaleString('pt-BR'));
      setReferenceDate(data.referenceDate || "");
      setSource(data.source || "");
      // Verificar alertas configurados pelo usuário
      checkPriceAlerts(data.indices || {}, data.cryptoDetails || {}, data.cryptoChanges || {});
      if (showToast) toast.success("Cotações atualizadas!");
    } catch {
      if (showToast) toast.error("Erro ao carregar cotações");
    } finally {
      setIsLoadingRates(false);
    }
  };

  const checkPriceAlerts = async (
    indicesData: Record<string, any>,
    cryptoData: Record<string, any>,
    cryptoChg: Record<string, number>,
  ) => {
    try {
      const { data: user } = await supabase.auth.getUser();
      if (!user.user) return;
      const { data: alerts } = await supabase
        .from("price_alerts")
        .select("*")
        .eq("enabled", true);
      if (!alerts?.length) return;

      // Buscar notificações recentes (últimas 6h) para evitar spam
      const sixHoursAgo = new Date(Date.now() - 6 * 60 * 60 * 1000).toISOString();
      const { data: recent } = await supabase
        .from("financial_notifications")
        .select("alert_id")
        .gte("created_at", sixHoursAgo);
      const recentIds = new Set((recent || []).map((r: any) => r.alert_id));

      const rows: any[] = [];
      for (const a of alerts as any[]) {
        if (recentIds.has(a.id)) continue;
        let variation: number | null = null;
        let price: number | null = null;
        if (a.asset_type === "index") {
          const info = indicesData[a.asset_symbol];
          if (info) { variation = Number(info.change); price = Number(info.value); }
        } else {
          const info = cryptoData[a.asset_symbol];
          variation = info ? Number(info.change24h) : (cryptoChg[a.asset_symbol] ?? null);
          price = info ? Number(info.price) : null;
        }
        if (variation === null || isNaN(variation)) continue;
        const abs = Math.abs(variation);
        const th = Number(a.threshold_percent);
        if (abs < th) continue;
        const dir = variation >= 0 ? "up" : "down";
        if (a.direction !== "both" && a.direction !== dir) continue;

        rows.push({
          user_id: user.user.id,
          alert_id: a.id,
          asset_symbol: a.asset_symbol,
          asset_name: a.asset_name,
          asset_type: a.asset_type,
          variation_percent: variation,
          threshold_percent: th,
          direction: dir,
          price,
          message: `${dir === "up" ? "🚀 Alta" : "⚠️ Queda"} de ${Math.abs(variation).toFixed(2)}% (limite ${th}%)${price ? ` — cotação atual: ${price.toLocaleString("pt-BR", { maximumFractionDigits: 2 })}` : ""}`,
        });
      }
      if (rows.length) {
        await supabase.from("financial_notifications").insert(rows);
        // Disparo de e-mail (opt-in via profiles.email_alerts_enabled + notification_email)
        try {
          const { data: profile } = await supabase
            .from("profiles")
            .select("notification_email, email_alerts_enabled")
            .eq("user_id", user.user.id)
            .maybeSingle();
          const to = (profile as any)?.notification_email as string | undefined;
          const enabled = (profile as any)?.email_alerts_enabled !== false;
          if (enabled && to) {
            const origin = window.location.origin;
            await Promise.all(
              rows.map((r) =>
                supabase.functions.invoke("send-transactional-email", {
                  body: {
                    templateName: "financial-alert",
                    recipientEmail: to,
                    idempotencyKey: `alert-${r.alert_id}-${new Date().toISOString().slice(0, 13)}`,
                    templateData: {
                      assetName: r.asset_name,
                      assetSymbol: r.asset_symbol,
                      assetType: r.asset_type,
                      variationPercent: r.variation_percent,
                      thresholdPercent: r.threshold_percent,
                      direction: r.direction,
                      price: r.price,
                      message: r.message,
                      appUrl: `${origin}/financial-center`,
                    },
                  },
                }),
              ),
            );
          }
        } catch (err) {
          console.warn("email alert send failed", err);
        }
      }
    } catch (e) {
      console.error("checkPriceAlerts", e);
    }
  };



  const convertCurrency = () => {
    if (!rates || !amount) return;
    const amountNum = parseFloat(amount);
    if (isNaN(amountNum)) return;
    let result = amountNum;
    const fromRate = rates[fromCurrency] as number;
    const toRate = rates[toCurrency] as number;
    if (fromCurrency !== "BRL") result = result * fromRate;
    if (toCurrency !== "BRL") result = result / toRate;
    setConvertedValue(result);
  };


  const swapCurrencies = () => {
    setFromCurrency(toCurrency);
    setToCurrency(fromCurrency);
  };

  // Calculator
  const handleCalcNumber = (num: string) => {
    if (num === "." && calcHasDecimal) return;
    if (num === ".") setCalcHasDecimal(true);
    setCalcDisplay(prev => prev === "0" && num !== "." ? num : prev + num);
  };

  const handleCalcOperation = (op: string) => {
    setCalcPrevValue(parseFloat(calcDisplay));
    setCalcOperation(op);
    setCalcDisplay("0");
    setCalcHasDecimal(false);
  };

  const handleCalcEquals = () => {
    if (calcPrevValue === null || calcOperation === null) return;
    const current = parseFloat(calcDisplay);
    const ops: Record<string, number> = {
      "+": calcPrevValue + current,
      "-": calcPrevValue - current,
      "×": calcPrevValue * current,
      "÷": current !== 0 ? calcPrevValue / current : 0,
    };
    const result = ops[calcOperation] ?? 0;
    setCalcDisplay(Number(result.toFixed(8)).toString());
    setCalcPrevValue(null);
    setCalcOperation(null);
    setCalcHasDecimal(false);
  };

  const handleCalcClear = () => {
    setCalcDisplay("0");
    setCalcPrevValue(null);
    setCalcOperation(null);
    setCalcHasDecimal(false);
  };

  const formatRate = (code: string, value: number) => {
    if (!value) return "—";
    if (code === "BTC" || code === "ETH") return `R$ ${value.toLocaleString('pt-BR', { maximumFractionDigits: 0 })}`;
    if (code === "JPY" || code === "ARS" || code === "MXN") return `R$ ${value.toFixed(4)}`;
    return `R$ ${value.toFixed(2)}`;
  };

  const getIndexDisplay = (symbol: string) => {
    const data = indices[symbol];
    if (!data) return null;
    return data;
  };

  const ibov = getIndexDisplay("^BVSP");
  const ibrx = getIndexDisplay("^IBX50");
  const sp500 = getIndexDisplay("^GSPC");
  const nasdaq = getIndexDisplay("^IXIC");
  const dji = getIndexDisplay("^DJI");
  const xfix = getIndexDisplay("XFIX11.SA");
  const bova = getIndexDisplay("BOVA11.SA");
  const smal = getIndexDisplay("SMAL11.SA");
  const ftse = getIndexDisplay("^FTSE");
  const dax = getIndexDisplay("^GDAXI");
  const cac = getIndexDisplay("^FCHI");
  const nikkei = getIndexDisplay("^N225");
  const hsi = getIndexDisplay("^HSI");
  const stoxx = getIndexDisplay("^STOXX50E");


  const IndexCard = ({ name, symbol, data, desc, highlight }: { name: string; symbol: string; data: IndexData | null; desc: string; highlight?: boolean }) => (
    <div className={`p-4 rounded-xl border bg-gradient-to-br ${data && data.change >= 0 ? "from-green-500/15 to-green-600/5 border-green-500/40 shadow-green-500/10" : "from-red-500/15 to-red-600/5 border-red-500/40 shadow-red-500/10"} shadow-xl transition-all hover:scale-[1.03] relative overflow-hidden ${highlight ? "ring-2 ring-primary ring-offset-2 ring-offset-background" : ""}`}>
      {highlight && (
        <div className="absolute top-0 right-0 bg-primary text-[8px] font-black text-white px-2 py-0.5 rounded-bl-lg uppercase tracking-widest shadow-sm z-10">
          Destaque B3
        </div>
      )}
      <div className="flex items-start justify-between relative z-10">
        <div>
          <p className="text-[10px] text-muted-foreground uppercase font-black tracking-widest opacity-80">{desc}</p>
          <p className="font-black text-sm mt-0.5 text-white">{name}</p>
        </div>
        {data ? (
          <Badge variant={data.change >= 0 ? "success" : "destructive"} className="text-[10px] gap-1 px-1.5 h-5 font-black shadow-sm">
            {data.change >= 0 ? <TrendingUp className="h-2.5 w-2.5" /> : <TrendingDown className="h-2.5 w-2.5" />}
            {data.change >= 0 ? "+" : ""}{data.change.toFixed(2)}%
          </Badge>
        ) : <Badge variant="outline" className="text-[10px] h-5 opacity-50">—</Badge>}
      </div>
      <p className="text-3xl font-black mt-3 text-white tracking-tighter drop-shadow-md relative z-10">
        {data ? data.value.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : "—"}
      </p>
      {data?.history && data.history.length > 2 && (
        <div className="h-12 -mx-1 mt-2 relative z-10">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data.history} margin={{ top: 2, right: 0, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id={`spark-${symbol}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={data.change >= 0 ? "#10b981" : "#ef4444"} stopOpacity={0.55} />
                  <stop offset="100%" stopColor={data.change >= 0 ? "#10b981" : "#ef4444"} stopOpacity={0} />
                </linearGradient>
              </defs>
              <YAxis hide domain={["dataMin", "dataMax"]} />
              <Area type="monotone" dataKey="v" stroke={data.change >= 0 ? "#10b981" : "#ef4444"} strokeWidth={1.5} fill={`url(#spark-${symbol})`} isAnimationActive={false} />
              <ReTooltip
                contentStyle={{ background: "rgba(15,23,42,0.95)", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 8, fontSize: 11 }}
                labelFormatter={(l) => new Date(Number(l)).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}
                formatter={(v: number) => [v.toLocaleString('pt-BR', { maximumFractionDigits: 2 }), 'Valor']}
                labelStyle={{ color: '#94a3b8' }}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
      {data && (data.dayHigh || data.dayLow) ? (
        <div className="flex items-center justify-between mt-2 pt-2 border-t border-white/5 text-[9px] font-mono relative z-10">
          <span className="text-emerald-400">▲ {data.dayHigh?.toLocaleString('pt-BR', { maximumFractionDigits: 2 }) || "—"}</span>
          <span className="text-red-400">▼ {data.dayLow?.toLocaleString('pt-BR', { maximumFractionDigits: 2 }) || "—"}</span>
          {data.previousClose ? (
            <span className="text-muted-foreground">Fech. {data.previousClose.toLocaleString('pt-BR', { maximumFractionDigits: 2 })}</span>
          ) : null}
        </div>
      ) : null}
      <p className="text-[9px] text-muted-foreground mt-1 font-mono font-bold uppercase tracking-tighter opacity-70 relative z-10">{symbol}</p>
    </div>
  );

  // Ranking maiores altas/baixas
  const INDEX_LABELS: Record<string, string> = {
    "^BVSP": "IBOVESPA", "^IBX50": "IBrX 50", "XFIX11.SA": "IFIX", "BOVA11.SA": "BOVA11", "SMAL11.SA": "SMAL11 (Small Caps)",
    "^GSPC": "S&P 500", "^IXIC": "NASDAQ", "^DJI": "DOW JONES",
    "^FTSE": "FTSE 100", "^GDAXI": "DAX", "^FCHI": "CAC 40",
    "^STOXX50E": "EURO STOXX 50", "^N225": "NIKKEI 225", "^HSI": "HANG SENG",
  };
  const CRYPTO_LABELS: Record<string, string> = {
    BTC: "Bitcoin", ETH: "Ethereum", SOL: "Solana", BNB: "BNB", XRP: "Ripple", ADA: "Cardano", DOGE: "Dogecoin",
  };

  // Ranking unificado: índices + criptos com detalhes completos
  const rankingItems = useMemo(() => {
    const idx = Object.entries(indices).map(([sym, d]) => ({
      key: sym, label: INDEX_LABELS[sym] || sym, symbol: sym, kind: "Índice" as const,
      value: d.value, change: d.change, dayHigh: d.dayHigh, dayLow: d.dayLow,
      previousClose: d.previousClose, history: d.history,
    }));
    const crypto = Object.entries(cryptoDetails).map(([code, det]) => ({
      key: `crypto-${code}`, label: CRYPTO_LABELS[code] || code, symbol: `${code}/BRL`, kind: "Cripto" as const,
      value: (rates?.[code] as number) || 0, change: cryptoChanges[code] ?? 0,
      dayHigh: det.high24h, dayLow: det.low24h,
      previousClose: (rates?.[code] as number) && cryptoChanges[code]
        ? (rates![code] as number) / (1 + cryptoChanges[code] / 100)
        : undefined,
      history: undefined as HistoryPoint[] | undefined,
    }));
    return [...idx, ...crypto];
  }, [indices, cryptoDetails, cryptoChanges, rates]);
  const topGainers = useMemo(() => [...rankingItems].filter(i => i.change > 0).sort((a, b) => b.change - a.change).slice(0, 8), [rankingItems]);
  const topLosers = useMemo(() => [...rankingItems].filter(i => i.change < 0).sort((a, b) => a.change - b.change).slice(0, 8), [rankingItems]);


  const [profile, setProfile] = useState<any>(null);

  useEffect(() => {
    const fetchProfile = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        const { data } = await supabase.from('profiles').select('*').eq('user_id', user.id).maybeSingle();
        setProfile(data);
      }
    };
    fetchProfile();
  }, []);

  const businessLogo = useMemo(() => {
    if (profile?.custom_logo_url) {
      return `${profile.custom_logo_url}?v=${new Date(profile.updated_at || Date.now()).getTime()}`;
    }
    return null;
  }, [profile]);

  return (
    <div className="min-h-screen bg-background flex flex-col transition-colors duration-300">
      <header className="border-b border-border bg-card/80 backdrop-blur-md sticky top-0 z-40 shadow-sm">
        <div className="container mx-auto px-4 py-3 md:py-4">
          <div className="flex items-center gap-3">
            {profile?.custom_logo_url && (
              <img src={businessLogo} alt="Logo" className="h-8 w-8 md:h-10 md:w-10 object-contain flex-shrink-0" />
            )}
            <Button onClick={() => navigate("/")} variant="ghost" size="sm">
              <ArrowLeft className="h-4 w-4 mr-2" />
              Voltar
            </Button>
            <div>
              <h1 className="text-xl md:text-2xl font-bold text-foreground">Centro Financeiro</h1>
              <p className="text-xs text-muted-foreground">Cotações em tempo real · Bolsas · Conversão de moedas</p>
            </div>
            <div className="ml-auto flex items-center gap-2 flex-wrap">
              <button
                onClick={() => setAutoRefresh(v => !v)}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-widest border transition-all ${autoRefresh ? "bg-emerald-500/10 border-emerald-500/40 text-emerald-400" : "bg-muted/20 border-border/40 text-muted-foreground hover:text-white"}`}
                title={autoRefresh ? "Atualização automática ativa" : "Atualização automática pausada"}
              >
                <span className={`w-1.5 h-1.5 rounded-full ${autoRefresh ? "bg-emerald-400 animate-pulse" : "bg-muted-foreground"}`} />
                Auto {autoRefresh ? "ON" : "OFF"}
              </button>
              {autoRefresh && (
                <select
                  value={refreshInterval}
                  onChange={(e) => setRefreshInterval(Number(e.target.value))}
                  className="text-[10px] font-mono bg-muted/20 border border-border/40 rounded-full px-2 py-1 text-white outline-none hover:border-primary/50"
                >
                  <option value={15}>15s</option>
                  <option value={30}>30s</option>
                  <option value={60}>1min</option>
                  <option value={300}>5min</option>
                </select>
              )}
              <PriceAlertsManager assets={alertAssets} />
              <Button onClick={() => loadCurrencyRates(true)} disabled={isLoadingRates} size="sm" variant="outline">
                <RefreshCw className={`h-4 w-4 mr-2 ${isLoadingRates ? "animate-spin" : ""}`} />
                Atualizar
              </Button>
            </div>

          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-6 space-y-8 flex-1 pb-12">

        {/* Moedas Fiat */}
        <Card className="bg-card/40 border-border/50 shadow-xl overflow-hidden backdrop-blur-sm">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div>
                <CardTitle className="flex items-center gap-2 text-xl font-black uppercase tracking-tight text-white">
                  <DollarSign className="h-6 w-6 text-primary animate-pulse" />
                  Moedas Globais
                  <span className="ml-2 flex items-center gap-1 text-[10px] font-bold text-emerald-400 normal-case">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" /> Ao vivo
                  </span>
                </CardTitle>
                <CardDescription className="text-xs mt-0.5">
                  {lastUpdate ? `Atualizado: ${lastUpdate}` : "Carregando..."}{referenceDate ? ` · Ref: ${referenceDate}` : ""}
                  {source ? ` · ${source}` : ""}
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {isLoadingRates && !rates ? (
              <div className="flex justify-center py-10"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>
            ) : rates ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
                {FIAT_CARDS.map(({ code, label, flag }) => (
                  <div key={code} className="p-4 rounded-xl border border-border/40 bg-gradient-to-br from-slate-800/60 to-slate-900/40 hover:border-primary/50 hover:scale-[1.02] transition-all shadow-md">
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-2xl">{flag}</span>
                      <span className="text-[10px] font-mono text-muted-foreground">{code}/BRL</span>
                    </div>
                    <p className="text-xs text-muted-foreground">{label}</p>
                    <p className="text-lg font-black text-white tracking-tight">{formatRate(code, rates[code] as number)}</p>
                  </div>
                ))}
              </div>
            ) : null}
          </CardContent>
        </Card>

        {/* Bitcoin — Índice Detalhado + Gráfico */}
        {bitcoin && (
          <Card className="bg-gradient-to-br from-orange-950/40 via-slate-900/70 to-slate-950/80 border-orange-500/30 shadow-2xl overflow-hidden backdrop-blur-sm">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between flex-wrap gap-3">
                <div>
                  <CardTitle className="flex items-center gap-2 text-xl font-black uppercase tracking-tight text-white">
                    <Bitcoin className="h-7 w-7 text-orange-400 drop-shadow-[0_0_8px_rgba(251,146,60,0.6)]" />
                    Bitcoin — Índice em Tempo Real
                    <Badge variant="outline" className="text-[10px] border-orange-500/50 text-orange-300 uppercase tracking-widest">#{bitcoin.marketCapRank}</Badge>
                  </CardTitle>
                  <CardDescription className="text-xs">Preço em BRL · histórico 7 dias · CoinGecko</CardDescription>
                </div>
                <div className="text-right">
                  <p className="text-3xl md:text-4xl font-black text-white tracking-tighter drop-shadow-[0_0_10px_rgba(251,146,60,0.4)]">
                    R$ {bitcoin.price.toLocaleString('pt-BR', { maximumFractionDigits: 0 })}
                  </p>
                  <Badge variant={bitcoin.change24h >= 0 ? "success" : "destructive"} className="text-xs font-black gap-1 mt-1">
                    {bitcoin.change24h >= 0 ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
                    {bitcoin.change24h >= 0 ? "+" : ""}{bitcoin.change24h.toFixed(2)}% (24h)
                  </Badge>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-5">
              {/* Chart */}
              {bitcoin.history?.length > 2 && (
                <div className="h-64 w-full bg-slate-950/40 rounded-xl border border-orange-500/10 p-3">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={bitcoin.history} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}>
                      <defs>
                        <linearGradient id="btcArea" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#f97316" stopOpacity={0.6} />
                          <stop offset="100%" stopColor="#f97316" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
                      <XAxis
                        dataKey="t"
                        tickFormatter={(t) => new Date(t).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}
                        tick={{ fill: '#94a3b8', fontSize: 10 }}
                        stroke="rgba(255,255,255,0.1)"
                        minTickGap={40}
                      />
                      <YAxis
                        tick={{ fill: '#94a3b8', fontSize: 10 }}
                        stroke="rgba(255,255,255,0.1)"
                        domain={["dataMin", "dataMax"]}
                        tickFormatter={(v) => `R$${(v / 1000).toFixed(0)}k`}
                        width={55}
                      />
                      <ReTooltip
                        contentStyle={{ background: "rgba(15,23,42,0.95)", border: "1px solid rgba(251,146,60,0.3)", borderRadius: 8, fontSize: 12 }}
                        labelFormatter={(l) => new Date(Number(l)).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}
                        formatter={(v: number) => [`R$ ${v.toLocaleString('pt-BR', { maximumFractionDigits: 0 })}`, 'BTC']}
                        labelStyle={{ color: '#fdba74' }}
                      />
                      <Area type="monotone" dataKey="v" stroke="#f97316" strokeWidth={2} fill="url(#btcArea)" isAnimationActive={false} />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              )}
              {/* Detail grid */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                {[
                  { label: "Máxima 24h", value: `R$ ${bitcoin.high24h.toLocaleString('pt-BR', { maximumFractionDigits: 0 })}`, color: "text-emerald-400", icon: TrendingUp },
                  { label: "Mínima 24h", value: `R$ ${bitcoin.low24h.toLocaleString('pt-BR', { maximumFractionDigits: 0 })}`, color: "text-red-400", icon: TrendingDown },
                  { label: "Máxima Histórica", value: `R$ ${bitcoin.ath.toLocaleString('pt-BR', { maximumFractionDigits: 0 })}`, color: "text-emerald-300", icon: Activity },
                  { label: "Mínima Histórica", value: `R$ ${bitcoin.atl.toLocaleString('pt-BR', { maximumFractionDigits: 2 })}`, color: "text-red-300", icon: Activity },
                ].map((k) => (
                  <div key={k.label} className="p-3 rounded-lg bg-slate-950/50 border border-orange-500/10">
                    <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-widest text-muted-foreground font-bold">
                      <k.icon className="h-3 w-3" /> {k.label}
                    </div>
                    <p className={`text-base font-black font-mono mt-1 ${k.color}`}>{k.value}</p>
                  </div>
                ))}
              </div>
              {/* Variações */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                {[
                  { label: "1h", v: bitcoin.change1h },
                  { label: "24h", v: bitcoin.change24h },
                  { label: "7 dias", v: bitcoin.change7d },
                  { label: "30 dias", v: bitcoin.change30d },
                ].map((c) => (
                  <div key={c.label} className={`p-3 rounded-lg border ${c.v >= 0 ? "bg-emerald-500/5 border-emerald-500/20" : "bg-red-500/5 border-red-500/20"}`}>
                    <p className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold">Variação {c.label}</p>
                    <p className={`text-lg font-black font-mono mt-0.5 ${c.v >= 0 ? "text-emerald-400" : "text-red-400"}`}>
                      {c.v >= 0 ? "+" : ""}{c.v.toFixed(2)}%
                    </p>
                  </div>
                ))}
              </div>
              {/* Market info */}
              <div className="grid grid-cols-2 md:grid-cols-3 gap-3 pt-2 border-t border-orange-500/10">
                <div>
                  <p className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold">Capitalização de Mercado</p>
                  <p className="text-sm font-black text-white font-mono">R$ {(bitcoin.marketCap / 1e12).toFixed(2)} tri</p>
                </div>
                <div>
                  <p className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold">Volume 24h</p>
                  <p className="text-sm font-black text-white font-mono">R$ {(bitcoin.volume24h / 1e9).toFixed(2)} bi</p>
                </div>
                <div>
                  <p className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold">Circulação / Máx.</p>
                  <p className="text-sm font-black text-white font-mono">
                    {(bitcoin.circulatingSupply / 1e6).toFixed(2)}M / {bitcoin.maxSupply ? `${(bitcoin.maxSupply / 1e6).toFixed(0)}M` : "∞"}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Criptomoedas */}
        <Card className="bg-card/40 border-orange-500/20 shadow-xl overflow-hidden backdrop-blur-sm">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-xl font-black uppercase tracking-tight text-white">
              <Bitcoin className="h-6 w-6 text-orange-400" />
              Criptomoedas
              <span className="ml-2 flex items-center gap-1 text-[10px] font-bold text-orange-400 normal-case">
                <span className="w-1.5 h-1.5 rounded-full bg-orange-400 animate-pulse" /> 24h
              </span>
            </CardTitle>
            <CardDescription className="text-xs">Cotações em BRL · variação 24h · CoinGecko</CardDescription>
          </CardHeader>
          <CardContent>
            {rates && (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-7 gap-3">
                {CRYPTO_CARDS.map(({ code, label, icon }) => {
                  const price = rates[code] as number | undefined;
                  const change = cryptoChanges[code];
                  const det = cryptoDetails[code];
                  const up = (change ?? 0) >= 0;
                  const fmtBig = (n: number) => {
                    if (n >= 1e12) return `R$ ${(n / 1e12).toFixed(2)} tri`;
                    if (n >= 1e9) return `R$ ${(n / 1e9).toFixed(2)} bi`;
                    if (n >= 1e6) return `R$ ${(n / 1e6).toFixed(2)} mi`;
                    return `R$ ${n.toLocaleString('pt-BR', { maximumFractionDigits: 0 })}`;
                  };
                  return (
                    <div key={code} className="p-4 rounded-xl border border-orange-500/20 bg-gradient-to-br from-orange-900/30 to-slate-900/60 hover:scale-[1.03] transition-all shadow-lg">
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-2xl">{icon}</span>
                        {typeof change === 'number' && (
                          <Badge variant={up ? "success" : "destructive"} className="text-[9px] gap-0.5 px-1 h-4 font-bold">
                            {up ? <TrendingUp className="h-2 w-2" /> : <TrendingDown className="h-2 w-2" />}
                            {up ? "+" : ""}{change.toFixed(2)}%
                          </Badge>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground">{label}</p>
                      <p className="text-base font-black text-white tracking-tight leading-tight">
                        {price ? `R$ ${price.toLocaleString('pt-BR', { maximumFractionDigits: price > 100 ? 0 : 4 })}` : "—"}
                      </p>
                      <p className="text-[10px] text-muted-foreground font-mono">{code}/BRL</p>
                      {det && (
                        <div className="mt-2 pt-2 border-t border-orange-500/10 space-y-0.5">
                          <div className="flex justify-between text-[9px] font-mono">
                            <span className="text-emerald-400">▲ {det.high24h.toLocaleString('pt-BR', { maximumFractionDigits: det.high24h > 100 ? 0 : 4 })}</span>
                            <span className="text-red-400">▼ {det.low24h.toLocaleString('pt-BR', { maximumFractionDigits: det.low24h > 100 ? 0 : 4 })}</span>
                          </div>
                          <p className="text-[9px] text-muted-foreground font-mono">Cap: {fmtBig(det.marketCap)}</p>
                          <p className="text-[9px] text-muted-foreground font-mono">Vol 24h: {fmtBig(det.volume24h)}</p>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Destaques B3 */}
        <section className="space-y-4">
          <div className="flex items-center gap-2 px-1">
            <div className="w-1 h-6 bg-emerald-500 rounded-full" />
            <h2 className="text-xl font-black text-white uppercase tracking-tighter italic">Destaques B3 — Brasil</h2>
          </div>
          <Card className="bg-card/40 border-border/50 shadow-xl overflow-hidden backdrop-blur-sm">
            <CardContent className="pt-6">
              <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-3">
                <IndexCard name="IBOVESPA" symbol="^BVSP" data={ibov} desc="Principal índice B3" highlight />
                <IndexCard name="IBrX 50" symbol="^IBX50" data={ibrx} desc="50 mais líquidas B3" highlight />
                <IndexCard name="IFIX" symbol="XFIX11.SA" data={xfix} desc="Fundos Imobiliários" highlight />
                <IndexCard name="BOVA11" symbol="BOVA11.SA" data={bova} desc="ETF IBOVESPA" />
                <IndexCard name="SMAL11" symbol="SMAL11.SA" data={smal} desc="Small Caps (SMLL)" />
              </div>
            </CardContent>
          </Card>
        </section>

        {/* Bolsas Globais */}
        <section className="space-y-4">
          <div className="flex items-center gap-2 px-1">
            <div className="w-1 h-6 bg-primary rounded-full" />
            <h2 className="text-xl font-black text-white uppercase tracking-tighter italic">Bolsas Globais</h2>
          </div>
          <Card className="bg-card/40 border-border/50 shadow-xl overflow-hidden backdrop-blur-sm">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-lg font-black uppercase tracking-tight text-white">
                <BarChart2 className="h-5 w-5 text-primary" />
                Principais Índices Mundiais
              </CardTitle>
              <CardDescription className="text-xs">EUA · Europa · Ásia — dados em tempo real via Yahoo Finance</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3">
                <IndexCard name="S&P 500" symbol="^GSPC" data={sp500} desc="🇺🇸 Top 500 EUA" />
                <IndexCard name="NASDAQ" symbol="^IXIC" data={nasdaq} desc="🇺🇸 Tech EUA" />
                <IndexCard name="DOW JONES" symbol="^DJI" data={dji} desc="🇺🇸 Industrial EUA" />
                <IndexCard name="FTSE 100" symbol="^FTSE" data={ftse} desc="🇬🇧 Londres" />
                <IndexCard name="DAX" symbol="^GDAXI" data={dax} desc="🇩🇪 Alemanha" />
                <IndexCard name="CAC 40" symbol="^FCHI" data={cac} desc="🇫🇷 França" />
                <IndexCard name="EURO STOXX 50" symbol="^STOXX50E" data={stoxx} desc="🇪🇺 Zona do Euro" />
                <IndexCard name="NIKKEI 225" symbol="^N225" data={nikkei} desc="🇯🇵 Tóquio" />
                <IndexCard name="HANG SENG" symbol="^HSI" data={hsi} desc="🇭🇰 Hong Kong" />
              </div>
              {!isLoadingRates && Object.keys(indices).length === 0 && (
                <p className="text-center text-muted-foreground text-sm py-4">
                  Dados de bolsa podem estar indisponíveis fora do horário de mercado.
                </p>
              )}
            </CardContent>
          </Card>
        </section>

        {/* Maiores Altas / Maiores Baixas — DETALHADO */}
        {(topGainers.length > 0 || topLosers.length > 0) && (
          <section className="space-y-4">
            <div className="flex items-center gap-2 px-1">
              <div className="w-1 h-6 bg-gradient-to-b from-emerald-500 to-red-500 rounded-full" />
              <h2 className="text-xl font-black text-white uppercase tracking-tighter italic">Ganhadores & Perdedores do Pregão</h2>
              <Badge variant="outline" className="text-[9px] font-mono uppercase tracking-widest ml-auto">
                Índices + Criptos · {rankingItems.length} ativos
              </Badge>
            </div>

            <div className="grid md:grid-cols-2 gap-4">
              {[
                { title: "Maiores Altas", items: topGainers, isUp: true, Icon: TrendingUp, empty: "Nenhum ativo em alta neste pregão." },
                { title: "Maiores Baixas", items: topLosers, isUp: false, Icon: TrendingDown, empty: "Nenhum ativo em queda neste pregão." },
              ].map(({ title, items, isUp, Icon, empty }) => (
                <Card key={title} className={`bg-gradient-to-br ${isUp ? "from-emerald-950/40 border-emerald-500/30" : "from-red-950/40 border-red-500/30"} to-slate-900/60 shadow-xl overflow-hidden backdrop-blur-sm`}>
                  <CardHeader className="pb-3">
                    <CardTitle className={`flex items-center gap-2 text-base font-black uppercase tracking-tight text-white`}>
                      <Icon className={`h-5 w-5 ${isUp ? "text-emerald-400" : "text-red-400"}`} />
                      {title}
                    </CardTitle>
                    <CardDescription className="text-xs flex items-center justify-between">
                      <span>Detalhado por variação diária</span>
                      <span className="font-mono text-[10px] flex items-center gap-1">
                        <Clock className="h-3 w-3" /> {lastUpdate || "—"} · Yahoo/CoinGecko
                      </span>
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    {items.length === 0 ? (
                      <p className="text-xs text-muted-foreground text-center py-4">{empty}</p>
                    ) : (
                      <ul className="space-y-2">
                        {items.map((i, idx) => (
                          <li key={i.key} className={`p-3 rounded-lg border transition-colors ${isUp ? "bg-emerald-500/5 border-emerald-500/10 hover:bg-emerald-500/10" : "bg-red-500/5 border-red-500/10 hover:bg-red-500/10"}`}>
                            <div className="flex items-start justify-between gap-3">
                              <div className="flex items-start gap-3 min-w-0 flex-1">
                                <span className={`text-[11px] font-black w-6 pt-0.5 ${isUp ? "text-emerald-400" : "text-red-400"}`}>#{idx + 1}</span>
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <p className="text-sm font-bold text-white truncate">{i.label}</p>
                                    <Badge variant="outline" className="text-[8px] px-1 h-4 uppercase font-black opacity-70">{i.kind}</Badge>
                                  </div>
                                  <p className="text-[9px] text-muted-foreground font-mono mt-0.5">{i.symbol}</p>
                                  <div className="mt-1.5 grid grid-cols-3 gap-2 text-[10px] font-mono">
                                    <div>
                                      <span className="text-muted-foreground block text-[8px] uppercase">Alta dia</span>
                                      <span className="text-emerald-400 font-bold">
                                        {i.dayHigh ? i.dayHigh.toLocaleString('pt-BR', { maximumFractionDigits: i.dayHigh > 100 ? 2 : 4 }) : "—"}
                                      </span>
                                    </div>
                                    <div>
                                      <span className="text-muted-foreground block text-[8px] uppercase">Baixa dia</span>
                                      <span className="text-red-400 font-bold">
                                        {i.dayLow ? i.dayLow.toLocaleString('pt-BR', { maximumFractionDigits: i.dayLow > 100 ? 2 : 4 }) : "—"}
                                      </span>
                                    </div>
                                    <div>
                                      <span className="text-muted-foreground block text-[8px] uppercase">Fech. ant.</span>
                                      <span className="text-white font-bold">
                                        {i.previousClose ? i.previousClose.toLocaleString('pt-BR', { maximumFractionDigits: i.previousClose > 100 ? 2 : 4 }) : "—"}
                                      </span>
                                    </div>
                                  </div>
                                </div>
                              </div>
                              <div className="text-right shrink-0">
                                <p className="text-sm font-black text-white font-mono">
                                  {i.value.toLocaleString('pt-BR', { maximumFractionDigits: i.value > 100 ? 2 : 4 })}
                                </p>
                                <Badge variant={i.change >= 0 ? "success" : "destructive"} className="text-[10px] h-5 px-1.5 font-black mt-1">
                                  {i.change >= 0 ? "+" : ""}{i.change.toFixed(2)}%
                                </Badge>
                                {i.history && i.history.length > 2 && (
                                  <div className="h-8 w-24 mt-1">
                                    <ResponsiveContainer width="100%" height="100%">
                                      <AreaChart data={i.history} margin={{ top: 0, right: 0, left: 0, bottom: 0 }}>
                                        <defs>
                                          <linearGradient id={`gl-${i.key}`} x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="0%" stopColor={i.change >= 0 ? "#10b981" : "#ef4444"} stopOpacity={0.5} />
                                            <stop offset="100%" stopColor={i.change >= 0 ? "#10b981" : "#ef4444"} stopOpacity={0} />
                                          </linearGradient>
                                        </defs>
                                        <YAxis hide domain={["dataMin", "dataMax"]} />
                                        <Area type="monotone" dataKey="v" stroke={i.change >= 0 ? "#10b981" : "#ef4444"} strokeWidth={1.5} fill={`url(#gl-${i.key})`} isAnimationActive={false} />
                                      </AreaChart>
                                    </ResponsiveContainer>
                                  </div>
                                )}
                              </div>
                            </div>
                          </li>
                        ))}
                      </ul>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>

            {/* Painel educativo: como interpretar os movimentos */}
            <Card className="bg-gradient-to-br from-primary/10 via-slate-900/60 to-slate-950/70 border-primary/30 shadow-xl backdrop-blur-sm">
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base font-black uppercase tracking-tight text-white">
                  <Activity className="h-5 w-5 text-primary" />
                  Como interpretar & estimar rendimento
                </CardTitle>
                <CardDescription className="text-xs">
                  Base rápida para entender o que a variação diária significa para o seu investimento.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid md:grid-cols-3 gap-3 text-xs">
                  <div className="p-3 rounded-lg bg-emerald-500/5 border border-emerald-500/20">
                    <p className="text-emerald-400 font-black uppercase tracking-widest text-[10px] mb-1">▲ Ativos em Alta</p>
                    <p className="text-muted-foreground leading-relaxed">
                      Preço subiu vs. fechamento anterior. Mostra <strong className="text-white">momentum comprador</strong>, mas alta pontual não garante tendência — analise 7d/30d antes de comprar.
                    </p>
                  </div>
                  <div className="p-3 rounded-lg bg-red-500/5 border border-red-500/20">
                    <p className="text-red-400 font-black uppercase tracking-widest text-[10px] mb-1">▼ Ativos em Baixa</p>
                    <p className="text-muted-foreground leading-relaxed">
                      Preço caiu no dia. Pode ser <strong className="text-white">oportunidade de entrada</strong> em ativos sólidos ou sinal de risco — combine com notícias e fundamentos.
                    </p>
                  </div>
                  <div className="p-3 rounded-lg bg-primary/5 border border-primary/20">
                    <p className="text-primary font-black uppercase tracking-widest text-[10px] mb-1">≈ Rendimento estimado</p>
                    <p className="text-muted-foreground leading-relaxed">
                      Aplicando <strong className="text-white">R$ 1.000</strong> com a variação diária do ativo, o resultado projetado seria: valor investido × (1 + variação %).
                    </p>
                  </div>
                </div>

                {/* Simulação R$1000 com base nos gainers */}
                <div>
                  <p className="text-[11px] font-black text-primary uppercase tracking-widest mb-2 flex items-center gap-2">
                    <BarChart2 className="h-3.5 w-3.5" />
                    Simulação: R$ 1.000 investidos hoje (variação diária)
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6 gap-2">
                    {[...topGainers.slice(0, 3), ...topLosers.slice(0, 3)].map(i => {
                      const result = 1000 * (1 + i.change / 100);
                      const profit = result - 1000;
                      const up = profit >= 0;
                      return (
                        <div key={`sim-${i.key}`} className={`p-2 rounded-lg border ${up ? "bg-emerald-500/5 border-emerald-500/20" : "bg-red-500/5 border-red-500/20"}`}>
                          <p className="text-[10px] text-white font-bold truncate">{i.label}</p>
                          <p className={`text-sm font-black font-mono ${up ? "text-emerald-400" : "text-red-400"}`}>
                            R$ {result.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </p>
                          <p className={`text-[10px] font-mono ${up ? "text-emerald-400/70" : "text-red-400/70"}`}>
                            {up ? "+" : ""}R$ {profit.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                  <p className="text-[10px] text-muted-foreground italic mt-2 leading-relaxed">
                    ⚠️ <strong>Aviso:</strong> Simulação puramente ilustrativa baseada na variação de 1 pregão. Rendimento passado não garante rendimento futuro. Consulte um profissional certificado antes de investir.
                  </p>
                </div>
              </CardContent>
            </Card>
          </section>
        )}

        {/* Seção de Fontes */}
        <section className="bg-muted/20 border border-border/30 rounded-2xl p-6 backdrop-blur-sm">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-3">
              <h3 className="text-sm font-bold text-primary uppercase tracking-widest flex items-center gap-2">
                <RefreshCw className="h-4 w-4" />
                Fontes & Fornecedores de Dados
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <a href="https://www.bcb.gov.br/estabilidadefinanceira/cotacaomoedas" target="_blank" rel="noopener noreferrer" 
                  className="flex items-center gap-2 text-xs text-muted-foreground hover:text-white transition-colors group">
                  <span className="w-1.5 h-1.5 rounded-full bg-green-500 group-hover:animate-ping" />
                  Banco Central (PTAX)
                </a>
                <a href="https://www.coingecko.com" target="_blank" rel="noopener noreferrer"
                  className="flex items-center gap-2 text-xs text-muted-foreground hover:text-white transition-colors group">
                  <span className="w-1.5 h-1.5 rounded-full bg-green-500 group-hover:animate-ping" />
                  CoinGecko (Crypto)
                </a>
                <a href="https://finance.yahoo.com" target="_blank" rel="noopener noreferrer"
                  className="flex items-center gap-2 text-xs text-muted-foreground hover:text-white transition-colors group">
                  <span className="w-1.5 h-1.5 rounded-full bg-green-500 group-hover:animate-ping" />
                  Yahoo Finance (Bolsas)
                </a>
              </div>
            </div>
            <div className="text-left md:text-right space-y-1">
              <p className="text-[10px] text-muted-foreground uppercase font-bold tracking-widest">Sincronização</p>
              <div className="flex items-center md:justify-end gap-2 text-white font-mono text-sm">
                <Clock className="h-4 w-4 text-primary" />
                {lastUpdate || "Sincronizando..."}
              </div>
              <p className="text-[10px] text-muted-foreground italic">Atualizado diariamente via API oficial</p>
            </div>
          </div>
        </section>

        {/* Calculadora + Conversor */}
        <div className="grid md:grid-cols-2 gap-6">
          {/* Calculadora */}
          <Card className="bg-card/40 border-border/50 shadow-xl overflow-hidden backdrop-blur-sm">
            <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-xl font-black uppercase tracking-tight text-white">
                  <Calculator className="h-6 w-6 text-primary" />
                  Calculadora Pro
                </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                <div className="bg-muted/50 p-4 rounded-xl text-right min-h-[80px] flex flex-col items-end justify-center shadow-inner border border-border/30">
                  {calcPrevValue !== null && (
                    <p className="text-xs text-primary font-bold animate-in fade-in slide-in-from-right-1">{calcPrevValue} {calcOperation}</p>
                  )}
                  <p className="text-4xl font-black font-mono truncate max-w-full text-white tracking-tighter">{calcDisplay}</p>
                </div>
                <div className="grid grid-cols-4 gap-2">
                  {["7","8","9","÷","4","5","6","×","1","2","3","-"].map(btn => (
                    <Button key={btn} onClick={() => ["÷","×","-","+"].includes(btn) ? handleCalcOperation(btn) : handleCalcNumber(btn)}
                      variant={["÷","×","-","+"].includes(btn) ? "secondary" : "outline"} className="h-12 text-lg font-semibold">
                      {btn}
                    </Button>
                  ))}
                  <Button onClick={handleCalcClear} variant="destructive" className="h-12 text-lg font-semibold">C</Button>
                  <Button onClick={() => handleCalcNumber("0")} variant="outline" className="h-12 text-lg font-semibold">0</Button>
                  <Button onClick={() => handleCalcNumber(".")} variant="outline" className="h-12 text-lg font-semibold">.</Button>
                  <Button onClick={() => handleCalcOperation("+")} variant="secondary" className="h-12 text-lg font-semibold">+</Button>
                  <Button onClick={handleCalcEquals} variant="default" className="col-span-4 h-12 text-lg font-semibold">=</Button>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Conversor */}
          <Card className="bg-card/40 border-border/50 shadow-xl overflow-hidden backdrop-blur-sm">
            <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-xl font-black uppercase tracking-tight text-white">
                  <ArrowRightLeft className="h-6 w-6 text-primary" />
                  Conversor de Moedas
                </CardTitle>
              <CardDescription className="text-xs">10 moedas + criptomoedas · PTAX Banco Central</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div>
                  <Label className="text-sm">Valor</Label>
                  <Input type="number" value={amount} onChange={e => setAmount(e.target.value)}
                    placeholder="Digite o valor" className="mt-1 text-lg font-semibold" />
                </div>

                <div className="grid grid-cols-[1fr_auto_1fr] gap-2 items-end">
                  <div>
                    <Label className="text-sm">De</Label>
                    <Select value={fromCurrency} onValueChange={setFromCurrency}>
                      <SelectTrigger className="mt-1">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {CURRENCIES.map(c => (
                          <SelectItem key={c.code} value={c.code}>
                            <span className="mr-2">{c.flag}</span>{c.code} — {c.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <Button variant="ghost" size="icon" onClick={swapCurrencies} className="mb-0.5 shrink-0">
                    <ArrowRightLeft className="h-4 w-4" />
                  </Button>
                  <div>
                    <Label className="text-sm">Para</Label>
                    <Select value={toCurrency} onValueChange={setToCurrency}>
                      <SelectTrigger className="mt-1">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {CURRENCIES.map(c => (
                          <SelectItem key={c.code} value={c.code}>
                            <span className="mr-2">{c.flag}</span>{c.code} — {c.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                {convertedValue !== null && rates && (
                  <div className="bg-primary/5 border border-primary/20 p-6 rounded-xl text-center space-y-2 relative overflow-hidden">
                    <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-primary to-transparent opacity-50" />
                    <p className="text-xs text-muted-foreground font-medium uppercase tracking-widest">
                      {amount} {fromCurrency} equivale a
                    </p>
                    <div className="flex items-center justify-center gap-2">
                      <p className="text-4xl font-black text-white tracking-tight drop-shadow-sm">
                        {convertedValue.toLocaleString('pt-BR', {
                          minimumFractionDigits: toCurrency === 'BTC' || toCurrency === 'ETH' ? 6 : 2,
                          maximumFractionDigits: toCurrency === 'BTC' || toCurrency === 'ETH' ? 8 : toCurrency === 'JPY' || toCurrency === 'ARS' ? 4 : 2,
                        })}
                      </p>
                      <span className="text-lg font-bold text-primary">{toCurrency}</span>
                    </div>
                    {rates[fromCurrency] && rates[toCurrency] && (
                      <p className="text-[10px] text-muted-foreground pt-2 border-t border-border/30 mt-2 font-mono">
                        Taxa de câmbio: 1 {fromCurrency} = {(fromCurrency === "BRL" ? 1 / rates[toCurrency] : toCurrency === "BRL" ? rates[fromCurrency] : rates[fromCurrency] / rates[toCurrency]).toLocaleString('pt-BR', { maximumFractionDigits: 6 })} {toCurrency}
                      </p>
                    )}
                  </div>
                )}

                {!rates && !isLoadingRates && (
                  <p className="text-center text-muted-foreground text-sm py-2">Aguardando cotações...</p>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      </main>
      <Footer />
    </div>
  );
};

export default FinancialCenter;
