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

    // Try primary source: ExchangeRate-API (free, no key required)
    const exchangeRateResponse = await fetch("https://open.er-api.com/v6/latest/BRL");
    
    let rates: Record<string, number> = {};
    
    if (exchangeRateResponse.ok) {
      const exchangeData = await exchangeRateResponse.json();
      console.log("📊 ExchangeRate-API response:", JSON.stringify(exchangeData, null, 2));
      
      if (exchangeData.rates) {
        // Invert rates: API returns how much 1 BRL buys, we need how much 1 USD costs in BRL
        rates.USD = exchangeData.rates.USD ? Number((1 / exchangeData.rates.USD).toFixed(4)) : 0;
        rates.EUR = exchangeData.rates.EUR ? Number((1 / exchangeData.rates.EUR).toFixed(4)) : 0;
        rates.GBP = exchangeData.rates.GBP ? Number((1 / exchangeData.rates.GBP).toFixed(4)) : 0;
        rates.JPY = exchangeData.rates.JPY ? Number((1 / exchangeData.rates.JPY).toFixed(4)) : 0;
      }
    } else {
      console.warn("⚠️ ExchangeRate-API failed, trying Frankfurter API");
      
      // Fallback: Frankfurter API
      const frankfurterResponse = await fetch("https://api.frankfurter.app/latest?from=BRL&to=USD,EUR,GBP,JPY");
      if (frankfurterResponse.ok) {
        const frankfurterData = await frankfurterResponse.json();
        console.log("📊 Frankfurter API response:", frankfurterData);
        
        if (frankfurterData.rates) {
          rates.USD = frankfurterData.rates.USD ? Number((1 / frankfurterData.rates.USD).toFixed(4)) : 0;
          rates.EUR = frankfurterData.rates.EUR ? Number((1 / frankfurterData.rates.EUR).toFixed(4)) : 0;
          rates.GBP = frankfurterData.rates.GBP ? Number((1 / frankfurterData.rates.GBP).toFixed(4)) : 0;
          rates.JPY = frankfurterData.rates.JPY ? Number((1 / frankfurterData.rates.JPY).toFixed(4)) : 0;
        }
      }
    }

    // Get Bitcoin price from CoinGecko
    try {
      const btcResponse = await fetch("https://api.coingecko.com/api/v3/simple/price?ids=bitcoin&vs_currencies=brl");
      if (btcResponse.ok) {
        const btcData = await btcResponse.json();
        console.log("₿ CoinGecko BTC response:", btcData);
        rates.BTC = btcData.bitcoin?.brl || 0;
      }
    } catch (btcError) {
      console.warn("⚠️ CoinGecko BTC error:", btcError);
      rates.BTC = 0;
    }

    // Validate we have rates
    if (!rates.USD || rates.USD === 0) {
      throw new Error("Could not fetch valid exchange rates");
    }

    console.log("💱 Final real-time rates:", rates);

    return new Response(
      JSON.stringify({ 
        rates, 
        timestamp: new Date().toISOString(),
        source: "ExchangeRate-API + CoinGecko"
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
