import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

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
      const cotacao = data.value[0];
      const avg = (cotacao.cotacaoCompra + cotacao.cotacaoVenda) / 2;
      return Number(avg.toFixed(4));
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

    if (rateMap.USD > 0) {
      return { rates: rateMap, referenceDate: formatDateBCB(date) };
    }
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

// Multiple cryptos + 24h change from CoinGecko
const getCryptoRates = async (): Promise<{ rates: Record<string, number>; changes: Record<string, number> }> => {
  const rates: Record<string, number> = {};
  const changes: Record<string, number> = {};
  try {
    const ids = "bitcoin,ethereum,solana,binancecoin,ripple,cardano,dogecoin";
    const res = await fetch(
      `https://api.coingecko.com/api/v3/simple/price?ids=${ids}&vs_currencies=brl&include_24hr_change=true`,
      { signal: AbortSignal.timeout(8000) }
    );
    if (!res.ok) return { rates, changes };
    const d = await res.json();
    const map: Record<string, string> = {
      BTC: "bitcoin", ETH: "ethereum", SOL: "solana",
      BNB: "binancecoin", XRP: "ripple", ADA: "cardano", DOGE: "dogecoin",
    };
    for (const [code, id] of Object.entries(map)) {
      if (d[id]?.brl) {
        rates[code] = d[id].brl;
        changes[code] = d[id].brl_24h_change || 0;
      }
    }
  } catch (e) { console.warn("Crypto fetch err:", e); }
  return { rates, changes };
};

// Global indices from brapi.dev
const getIndices = async (): Promise<Record<string, { value: number; change: number }>> => {
  try {
    const tickers = [
      "^BVSP", "^GSPC", "^IXIC", "^DJI",
      "BOVA11.SA", "XFIX11.SA", "SMAL11.SA",
      "^FTSE", "^GDAXI", "^FCHI", "^N225", "^HSI", "^STOXX50E",
    ].join(",");
    const res = await fetch(
      `https://brapi.dev/api/quote/${tickers}?fundamental=false`,
      { signal: AbortSignal.timeout(10000) }
    );
    if (!res.ok) return {};
    const data = await res.json();
    const results: Record<string, { value: number; change: number }> = {};
    if (data?.results) {
      for (const item of data.results) {
        results[item.symbol] = {
          value: item.regularMarketPrice || 0,
          change: item.regularMarketChangePercent || 0,
        };
      }
    }
    return results;
  } catch (e) {
    console.warn("Indices error:", e);
    return {};
  }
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
    let source = "PTAX (Banco Central) + CoinGecko + brapi.dev";

    const missing = ['ARS', 'MXN', 'CNY'].filter(c => !rates[c] || rates[c] === 0);
    if (!rates.USD || rates.USD === 0) {
      const fb = await getFallbackRates();
      if (Object.keys(fb).length > 0) {
        rates = fb;
        source = "ExchangeRate-API + CoinGecko + brapi.dev";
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
