import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

// Format date as MM-DD-YYYY for BCB API
const formatDateBCB = (date: Date): string => {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const year = date.getFullYear();
  return `${month}-${day}-${year}`;
};

// Get PTAX rate for a specific date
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
    console.warn(`⚠️ PTAX fetch error for ${currency} on ${formattedDate}:`, e);
  }

  return 0;
};

// Scan up to 7 previous days to find the last business day with rates
const getLatestPTAXRates = async (): Promise<{ rates: Record<string, number>; referenceDate: string }> => {
  const currencies = ['USD', 'EUR', 'GBP', 'JPY'];
  const today = new Date();

  for (let daysBack = 0; daysBack <= 7; daysBack++) {
    const date = new Date(today);
    date.setDate(today.getDate() - daysBack);

    // Skip weekends (BCB doesn't publish on weekends)
    const dow = date.getDay();
    if (dow === 0 || dow === 6) continue;

    console.log(`📡 Trying PTAX for ${formatDateBCB(date)} (${daysBack} days back)`);

    const results = await Promise.all(currencies.map(c => getPTAXRate(c, date)));
    const [usd, eur, gbp, jpy] = results;

    if (usd > 0) {
      console.log(`✅ Got PTAX rates for ${formatDateBCB(date)}: USD=${usd} EUR=${eur} GBP=${gbp} JPY=${jpy}`);
      return {
        rates: { USD: usd, EUR: eur, GBP: gbp, JPY: jpy },
        referenceDate: formatDateBCB(date),
      };
    }
  }

  return { rates: { USD: 0, EUR: 0, GBP: 0, JPY: 0 }, referenceDate: '' };
};

// Fallback: use exchangerate-api (free, no key needed)
const getFallbackRates = async (): Promise<Record<string, number>> => {
  try {
    console.log("🔄 Trying fallback exchange rate API...");
    const response = await fetch("https://open.er-api.com/v6/latest/BRL", { signal: AbortSignal.timeout(8000) });
    if (!response.ok) return {};

    const data = await response.json();
    if (data.result !== "success" || !data.rates) return {};

    // Rates come as BRL per 1 unit of foreign — we need units of foreign per 1 BRL
    // open.er-api returns how many BRL = 1 foreign, so we invert
    // Actually, open.er-api returns: base=BRL, so rates.USD = how many USD = 1 BRL
    const r = data.rates;
    const toReais = (fxRate: number) => fxRate > 0 ? Number((1 / fxRate).toFixed(4)) : 0;

    return {
      USD: toReais(r.USD),
      EUR: toReais(r.EUR),
      GBP: toReais(r.GBP),
      JPY: toReais(r.JPY),
    };
  } catch (e) {
    console.warn("⚠️ Fallback API error:", e);
    return {};
  }
};

// Get BTC price from CoinGecko
const getBTCRate = async (): Promise<number> => {
  try {
    const response = await fetch("https://api.coingecko.com/api/v3/simple/price?ids=bitcoin&vs_currencies=brl", {
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) return 0;
    const data = await response.json();
    console.log("₿ CoinGecko BTC:", data?.bitcoin?.brl);
    return data?.bitcoin?.brl || 0;
  } catch (e) {
    console.warn("⚠️ CoinGecko BTC error:", e);
    return 0;
  }
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    console.log("🚀 Currency rates function started");

    // Fetch BTC in parallel with PTAX
    const [ptaxResult, btcRate] = await Promise.all([
      getLatestPTAXRates(),
      getBTCRate(),
    ]);

    let { rates, referenceDate } = ptaxResult;
    let source = "PTAX (Banco Central do Brasil) + CoinGecko";

    // If PTAX failed completely, use fallback
    if (rates.USD === 0) {
      console.log("⚠️ PTAX unavailable, using fallback rates");
      const fallback = await getFallbackRates();
      if (Object.keys(fallback).length > 0) {
        rates = fallback;
        source = "ExchangeRate-API (fallback) + CoinGecko";
        referenceDate = formatDateBCB(new Date());
      } else {
        throw new Error("Não foi possível obter cotações de nenhuma fonte disponível");
      }
    }

    const finalRates = { ...rates, BTC: btcRate };
    console.log("💱 Final rates:", finalRates, "Source:", source);

    return new Response(
      JSON.stringify({
        rates: finalRates,
        timestamp: new Date().toISOString(),
        source,
        referenceDate,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("💥 Error:", error);
    const errorMessage = error instanceof Error ? error.message : "Erro ao obter cotações";
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
