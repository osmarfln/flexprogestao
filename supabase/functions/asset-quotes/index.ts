import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// Map user symbol + type to Yahoo/CoinGecko id
const CG_MAP: Record<string, string> = {
  BTC: "bitcoin", ETH: "ethereum", SOL: "solana", BNB: "binancecoin",
  XRP: "ripple", ADA: "cardano", DOGE: "dogecoin",
};

const yahooSymbol = (symbol: string, type: string): string | null => {
  if (type === "cripto") return null;
  if (type === "renda_fixa") return null;
  if (symbol.startsWith("^")) return symbol;
  if (symbol.includes(".")) return symbol;
  // B3 tickers get .SA suffix
  return `${symbol}.SA`;
};

const getYahoo = async (sym: string) => {
  try {
    const r = await fetch(
      `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(sym)}?interval=1d&range=5d`,
      { headers: { "User-Agent": "Mozilla/5.0" } },
    );
    if (!r.ok) return null;
    const j = await r.json();
    const meta = j?.chart?.result?.[0]?.meta;
    if (!meta) return null;
    const price = meta.regularMarketPrice ?? 0;
    const prev = meta.chartPreviousClose ?? meta.previousClose ?? 0;
    const change = prev ? ((price - prev) / prev) * 100 : 0;
    return {
      price,
      previousClose: prev,
      change24h: change,
      dayHigh: meta.regularMarketDayHigh ?? 0,
      dayLow: meta.regularMarketDayLow ?? 0,
      currency: meta.currency ?? "BRL",
    };
  } catch { return null; }
};

const getCrypto = async (symbols: string[]) => {
  const ids = symbols.map(s => CG_MAP[s.toUpperCase()]).filter(Boolean).join(",");
  if (!ids) return {};
  try {
    const r = await fetch(
      `https://api.coingecko.com/api/v3/coins/markets?vs_currency=brl&ids=${ids}&price_change_percentage=24h`,
    );
    if (!r.ok) return {};
    const arr = await r.json();
    const out: Record<string, any> = {};
    for (const c of arr) {
      const sym = Object.keys(CG_MAP).find(k => CG_MAP[k] === c.id);
      if (sym) {
        out[sym] = {
          price: c.current_price,
          previousClose: c.current_price / (1 + (c.price_change_percentage_24h ?? 0) / 100),
          change24h: c.price_change_percentage_24h ?? 0,
          dayHigh: c.high_24h ?? 0,
          dayLow: c.low_24h ?? 0,
          currency: "BRL",
        };
      }
    }
    return out;
  } catch { return {}; }
};

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const { assets } = await req.json(); // [{symbol, type}]
    if (!Array.isArray(assets)) throw new Error("assets required");

    const cryptos = assets.filter(a => a.type === "cripto").map(a => a.symbol);
    const cryptoQuotes = await getCrypto(cryptos);

    const others = assets.filter(a => a.type !== "cripto" && a.type !== "renda_fixa");
    const yahooResults = await Promise.all(
      others.map(async a => {
        const s = yahooSymbol(a.symbol, a.type);
        return { symbol: a.symbol, quote: s ? await getYahoo(s) : null };
      }),
    );

    const quotes: Record<string, any> = { ...cryptoQuotes };
    for (const { symbol, quote } of yahooResults) if (quote) quotes[symbol] = quote;

    return new Response(
      JSON.stringify({ quotes, timestamp: new Date().toISOString() }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (e) {
    return new Response(
      JSON.stringify({ error: e instanceof Error ? e.message : "erro" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
});
