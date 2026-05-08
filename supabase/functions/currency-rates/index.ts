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

// Fetch all PTAX currencies, scanning up to 7 days back
const getLatestPTAXRates = async (): Promise<{ rates: Record<string, number>; referenceDate: string }> => {
  // BCB supports these codes (ARS, MXN, CNY not available on PTAX — filled by fallback)
  const ptaxCurrencies = ['USD', 'EUR', 'GBP', 'JPY', 'CAD', 'AUD', 'CHF'];
  const today = new Date();

  for (let daysBack = 0; daysBack <= 7; daysBack++) {
    const date = new Date(today);
    date.setDate(today.getDate() - daysBack);
    const dow = date.getDay();
    if (dow === 0 || dow === 6) continue;

    console.log(`📡 Trying PTAX for ${formatDateBCB(date)} (${daysBack} days back)`);

    const results = await Promise.all(ptaxCurrencies.map(c => getPTAXRate(c, date)));
    const rateMap: Record<string, number> = {};
    ptaxCurrencies.forEach((c, i) => { rateMap[c] = results[i]; });

    if (rateMap.USD > 0) {
      console.log(`✅ Got PTAX rates for ${formatDateBCB(date)}`);
      return { rates: rateMap, referenceDate: formatDateBCB(date) };
    }
  }

  return { rates: {}, referenceDate: '' };
};

// Fallback: open.er-api (free, no key, base BRL)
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
  } catch (e) {
    console.warn("⚠️ Fallback API error:", e);
    return {};
  }
};

// BTC price from CoinGecko
const getBTCRate = async (): Promise<number> => {
  try {
    const res = await fetch("https://api.coingecko.com/api/v3/simple/price?ids=bitcoin&vs_currencies=brl", { signal: AbortSignal.timeout(8000) });
    if (!res.ok) return 0;
    const data = await res.json();
    return data?.bitcoin?.brl || 0;
  } catch (e) { return 0; }
};

// ETH price from CoinGecko
const getETHRate = async (): Promise<number> => {
  try {
    const res = await fetch("https://api.coingecko.com/api/v3/simple/price?ids=ethereum&vs_currencies=brl", { signal: AbortSignal.timeout(8000) });
    if (!res.ok) return 0;
    const data = await res.json();
    return data?.ethereum?.brl || 0;
  } catch (e) { return 0; }
};

// Brazilian stock indices from brapi.dev (free tier)
const getBrazilianIndices = async (): Promise<Record<string, { value: number; change: number }>> => {
  try {
    // IBOV, S&P500, NASDAQ, IFIX, BOVA11, SMAL11
    const tickers = "^BVSP,^GSPC,^IXIC,BOVA11.SA,XFIX11.SA,SMAL11.SA";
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
    console.log("📈 Brazilian indices:", results);
    return results;
  } catch (e) {
    console.warn("⚠️ Indices fetch error:", e);
    return {};
  }
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    console.log("🚀 Currency rates function started");

    const [ptaxResult, btcRate, ethRate, indices] = await Promise.all([
      getLatestPTAXRates(),
      getBTCRate(),
      getETHRate(),
      getBrazilianIndices(),
    ]);

    let { rates, referenceDate } = ptaxResult;
    let source = "PTAX (Banco Central do Brasil) + CoinGecko";

    // Always complement with fallback for currencies PTAX doesn't support (ARS, MXN, CNY)
    const missingCurrencies = ['ARS', 'MXN', 'CNY'].filter(c => !rates[c] || rates[c] === 0);
    if (!rates.USD || rates.USD === 0) {
      console.log("⚠️ PTAX unavailable, using fallback for all");
      const fallback = await getFallbackRates();
      if (Object.keys(fallback).length > 0) {
        rates = fallback;
        source = "ExchangeRate-API (fallback) + CoinGecko";
        referenceDate = formatDateBCB(new Date());
      } else {
        throw new Error("Não foi possível obter cotações de nenhuma fonte disponível");
      }
    } else if (missingCurrencies.length > 0) {
      console.log(`⚠️ Missing PTAX rates for ${missingCurrencies.join(', ')}, fetching from fallback`);
      const fallback = await getFallbackRates();
      for (const c of missingCurrencies) {
        if (fallback[c]) rates[c] = fallback[c];
      }
    }

    const finalRates = { ...rates, BTC: btcRate, ETH: ethRate };
    console.log("💱 Final rates:", finalRates);

    return new Response(
      JSON.stringify({
        rates: finalRates,
        indices,
        timestamp: new Date().toISOString(),
        source,
        referenceDate,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("💥 Error:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Erro ao obter cotações" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
