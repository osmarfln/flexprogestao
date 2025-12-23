import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    console.log("🚀 Currency rates function called - fetching real-time data");

    // Fetch real currency rates from Frankfurter API (based on European Central Bank)
    const currencyPromise = fetch("https://api.frankfurter.app/latest?from=BRL&to=USD,EUR,GBP,JPY");
    
    // Fetch Bitcoin price from CoinGecko API
    const btcPromise = fetch("https://api.coingecko.com/api/v3/simple/price?ids=bitcoin&vs_currencies=brl");

    const [currencyResponse, btcResponse] = await Promise.all([currencyPromise, btcPromise]);

    if (!currencyResponse.ok) {
      console.error("❌ Frankfurter API error:", currencyResponse.status);
      throw new Error("Failed to fetch currency rates");
    }

    const currencyData = await currencyResponse.json();
    console.log("📊 Frankfurter API response:", currencyData);

    // The API returns rates FROM BRL, we need to invert to get how much 1 USD/EUR/etc costs in BRL
    const rates: Record<string, number> = {};
    
    if (currencyData.rates) {
      // Invert rates: if 1 BRL = 0.19 USD, then 1 USD = 1/0.19 = 5.26 BRL
      rates.USD = currencyData.rates.USD ? Number((1 / currencyData.rates.USD).toFixed(4)) : 0;
      rates.EUR = currencyData.rates.EUR ? Number((1 / currencyData.rates.EUR).toFixed(4)) : 0;
      rates.GBP = currencyData.rates.GBP ? Number((1 / currencyData.rates.GBP).toFixed(4)) : 0;
      rates.JPY = currencyData.rates.JPY ? Number((1 / currencyData.rates.JPY).toFixed(4)) : 0;
    }

    // Get Bitcoin price
    if (btcResponse.ok) {
      const btcData = await btcResponse.json();
      console.log("₿ CoinGecko BTC response:", btcData);
      rates.BTC = btcData.bitcoin?.brl || 0;
    } else {
      console.warn("⚠️ CoinGecko API error, using fallback for BTC");
      rates.BTC = 0;
    }

    console.log("💱 Final real-time rates:", rates);

    return new Response(
      JSON.stringify({ 
        rates, 
        timestamp: new Date().toISOString(),
        source: "Frankfurter API (ECB) + CoinGecko"
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Error:", error);
    const errorMessage = error instanceof Error ? error.message : "Erro ao obter cotações";
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});