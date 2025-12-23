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
    console.log("🚀 Currency rates function called - fetching real-time data from AwesomeAPI");

    // AwesomeAPI - Brazilian API with real-time exchange rates
    const response = await fetch("https://economia.awesomeapi.com.br/json/last/USD-BRL,EUR-BRL,GBP-BRL,JPY-BRL,BTC-BRL");

    if (!response.ok) {
      console.error("❌ AwesomeAPI error:", response.status);
      throw new Error("Failed to fetch currency rates from AwesomeAPI");
    }

    const data = await response.json();
    console.log("📊 AwesomeAPI response:", JSON.stringify(data, null, 2));

    // Parse rates from AwesomeAPI format
    const rates: Record<string, number> = {
      USD: data.USDBRL?.bid ? Number(parseFloat(data.USDBRL.bid).toFixed(4)) : 0,
      EUR: data.EURBRL?.bid ? Number(parseFloat(data.EURBRL.bid).toFixed(4)) : 0,
      GBP: data.GBPBRL?.bid ? Number(parseFloat(data.GBPBRL.bid).toFixed(4)) : 0,
      JPY: data.JPYBRL?.bid ? Number(parseFloat(data.JPYBRL.bid).toFixed(4)) : 0,
      BTC: data.BTCBRL?.bid ? Number(parseFloat(data.BTCBRL.bid).toFixed(0)) : 0,
    };

    console.log("💱 Final real-time rates:", rates);

    return new Response(
      JSON.stringify({ 
        rates, 
        timestamp: new Date().toISOString(),
        source: "AwesomeAPI (Cotação em tempo real)"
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
