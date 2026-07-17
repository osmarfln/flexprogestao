import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const YAHOO_UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36";

const formatDateBCB = (date: Date): string => {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const year = date.getFullYear();
  return `${month}-${day}-${year}`;
};

const getPTAXRate = async (currency: string, date: Date): Promise<number> => {
  const formattedDate = formatDateBCB(date);
  const url = `https://olinda.bcb.gov.br/olinda/servico/PTAX/versao/v1/odata/CotacaoMoedaDia(moeda=@moeda,dataCotacao=@dataCotacao)?@moeda='${currency}'&@dataCotacao='${formattedDate}'&$format=json&$top=1&$orderby=dataHoraCotacao%20desc`;
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(8000) });
    if (!response.ok) return 0;
    const data = await response.json();
    if (data.value && data.value.length > 0) {
      const c = data.value[0];
      return Number(((c.cotacaoCompra + c.cotacaoVenda) / 2).toFixed(4));
    }
  } catch (e) {
    console.warn(`⚠️ PTAX error for ${currency}:`, e);
  }
  return 0;
};

const getLatestPTAXRates = async (): Promise<{ rates: Record<string, number>; referenceDate: string }> => {
  const ptaxCurrencies = ['USD', 'EUR', 'GBP', 'JPY', 'CAD', 'AUD', 'CHF'];
  const today = new Date();
  for (let daysBack = 0; daysBack <= 7; daysBack++) {
    const date = new Date(today);
    date.setDate(today.getDate() - daysBack);
    const dow = date.getDay();
    if (dow === 0 || dow === 6) continue;
    const results = await Promise.all(ptaxCurrencies.map(c => getPTAXRate(c, date)));
    const rateMap: Record<string, number> = {};
    ptaxCurrencies.forEach((c, i) => { rateMap[c] = results[i]; });
    if (rateMap.USD > 0) return { rates: rateMap, referenceDate: formatDateBCB(date) };
  }
  return { rates: {}, referenceDate: '' };
};

const getFallbackRates = async (): Promise<Record<string, number>> => {
  try {
    const response = await fetch("https://open.er-api.com/v6/latest/BRL", { signal: AbortSignal.timeout(8000) });
    if (!response.ok) return {};
    const data = await response.json();
    if (data.result !== "success" || !data.rates) return {};
    const r = data.rates;
    const toReais = (fx: number) => fx > 0 ? Number((1 / fx).toFixed(4)) : 0;
    return {
      USD: toReais(r.USD), EUR: toReais(r.EUR), GBP: toReais(r.GBP),
      JPY: toReais(r.JPY), CAD: toReais(r.CAD), AUD: toReais(r.AUD),
      CHF: toReais(r.CHF), ARS: toReais(r.ARS), MXN: toReais(r.MXN),
      CNY: toReais(r.CNY),
    };
  } catch { return {}; }
};

// Enriched crypto data via CoinGecko /coins/markets
const getCryptoRates = async (): Promise<{
  rates: Record<string, number>;
  changes: Record<string, number>;
  details: Record<string, { high24h: number; low24h: number; marketCap: number; volume24h: number }>;
}> => {
  const rates: Record<string, number> = {};
  const changes: Record<string, number> = {};
  const details: Record<string, { high24h: number; low24h: number; marketCap: number; volume24h: number }> = {};
  try {
    const ids = "bitcoin,ethereum,solana,binancecoin,ripple,cardano,dogecoin";
    const res = await fetch(
      `https://api.coingecko.com/api/v3/coins/markets?vs_currency=brl&ids=${ids}&price_change_percentage=24h`,
      { signal: AbortSignal.timeout(9000) }
    );
    if (!res.ok) return { rates, changes, details };
    const d = await res.json() as Array<any>;
    const map: Record<string, string> = {
      bitcoin: "BTC", ethereum: "ETH", solana: "SOL",
      binancecoin: "BNB", ripple: "XRP", cardano: "ADA", dogecoin: "DOGE",
    };
    for (const item of d) {
      const code = map[item.id];
      if (!code) continue;
      rates[code] = item.current_price || 0;
      changes[code] = item.price_change_percentage_24h || 0;
      details[code] = {
        high24h: item.high_24h || 0,
        low24h: item.low_24h || 0,
        marketCap: item.market_cap || 0,
        volume24h: item.total_volume || 0,
      };
    }
  } catch (e) { console.warn("Crypto fetch err:", e); }
  return { rates, changes, details };
};

// Yahoo Finance chart endpoint — no auth required
const getYahooQuote = async (symbol: string): Promise<{ value: number; change: number; previousClose: number; dayHigh: number; dayLow: number } | null> => {
  try {
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?interval=1d&range=5d`;
    const res = await fetch(url, {
      signal: AbortSignal.timeout(8000),
      headers: { "User-Agent": YAHOO_UA, "Accept": "application/json" },
    });
    if (!res.ok) return null;
    const data = await res.json();
    const meta = data?.chart?.result?.[0]?.meta;
    if (!meta) return null;
    const value = meta.regularMarketPrice ?? 0;
    const prev = meta.chartPreviousClose ?? meta.previousClose ?? value;
    const change = prev > 0 ? ((value - prev) / prev) * 100 : 0;
    return {
      value,
      change,
      previousClose: prev,
      dayHigh: meta.regularMarketDayHigh ?? 0,
      dayLow: meta.regularMarketDayLow ?? 0,
    };
  } catch (e) {
    console.warn(`Yahoo error for ${symbol}:`, e);
    return null;
  }
};

const getIndices = async (): Promise<Record<string, { value: number; change: number; previousClose: number; dayHigh: number; dayLow: number }>> => {
  const symbols = [
    "^BVSP", "^GSPC", "^IXIC", "^DJI",
    "BOVA11.SA", "XFIX11.SA", "SMAL11.SA",
    "^FTSE", "^GDAXI", "^FCHI", "^N225", "^HSI", "^STOXX50E",
  ];
  const results = await Promise.all(symbols.map(async s => [s, await getYahooQuote(s)] as const));
  const out: Record<string, any> = {};
  for (const [sym, data] of results) if (data) out[sym] = data;
  return out;
};

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const [ptaxResult, crypto, indices] = await Promise.all([
      getLatestPTAXRates(),
      getCryptoRates(),
      getIndices(),
    ]);

    let { rates, referenceDate } = ptaxResult;
    let source = "PTAX (Banco Central) + CoinGecko + Yahoo Finance";

    const missing = ['ARS', 'MXN', 'CNY'].filter(c => !rates[c] || rates[c] === 0);
    if (!rates.USD || rates.USD === 0) {
      const fb = await getFallbackRates();
      if (Object.keys(fb).length > 0) {
        rates = fb;
        source = "ExchangeRate-API + CoinGecko + Yahoo Finance";
        referenceDate = formatDateBCB(new Date());
      } else {
        throw new Error("Nenhuma fonte de cotações disponível");
      }
    } else if (missing.length > 0) {
      const fb = await getFallbackRates();
      for (const c of missing) if (fb[c]) rates[c] = fb[c];
    }

    const finalRates = { ...rates, ...crypto.rates };

    return new Response(
      JSON.stringify({
        rates: finalRates,
        cryptoChanges: crypto.changes,
        cryptoDetails: crypto.details,
        indices,
        timestamp: new Date().toISOString(),
        source,
        referenceDate,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Erro" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
