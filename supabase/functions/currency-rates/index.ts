import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// Helper to format date as MM-DD-YYYY for BCB API
const formatDateBCB = (date: Date): string => {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const year = date.getFullYear();
  return `${month}-${day}-${year}`;
};

// Get PTAX rate from Banco Central do Brasil
const getPTAXRate = async (currency: string, date: Date): Promise<number> => {
  const formattedDate = formatDateBCB(date);
  const url = `https://olinda.bcb.gov.br/olinda/servico/PTAX/versao/v1/odata/CotacaoMoedaDia(moeda=@moeda,dataCotacao=@dataCotacao)?@moeda='${currency}'&@dataCotacao='${formattedDate}'&$format=json&$top=1&$orderby=dataHoraCotacao%20desc`;
  
  console.log(`📡 Fetching PTAX for ${currency} on ${formattedDate}`);
  
  const response = await fetch(url);
  if (!response.ok) {
    console.warn(`⚠️ PTAX API error for ${currency}: ${response.status}`);
    return 0;
  }
  
  const data = await response.json();
  console.log(`📊 PTAX ${currency} response:`, JSON.stringify(data, null, 2));
  
  if (data.value && data.value.length > 0) {
    // Use average of buy and sell rates
    const cotacao = data.value[0];
    const avg = (cotacao.cotacaoCompra + cotacao.cotacaoVenda) / 2;
    return Number(avg.toFixed(4));
  }
  
  return 0;
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    console.log("🚀 Currency rates function called - fetching PTAX from Banco Central do Brasil");

    // Try today first, then yesterday (PTAX only updates on business days)
    let date = new Date();
    
    // Fetch all currencies in parallel
    let [usdRate, eurRate, gbpRate, jpyRate] = await Promise.all([
      getPTAXRate('USD', date),
      getPTAXRate('EUR', date),
      getPTAXRate('GBP', date),
      getPTAXRate('JPY', date),
    ]);

    // If no rates for today, try yesterday
    if (usdRate === 0) {
      console.log("⏮️ No rates for today, trying yesterday...");
      date.setDate(date.getDate() - 1);
      
      [usdRate, eurRate, gbpRate, jpyRate] = await Promise.all([
        getPTAXRate('USD', date),
        getPTAXRate('EUR', date),
        getPTAXRate('GBP', date),
        getPTAXRate('JPY', date),
      ]);
    }

    // If still no rates (weekend), try 2 days ago
    if (usdRate === 0) {
      console.log("⏮️ No rates for yesterday, trying 2 days ago...");
      date.setDate(date.getDate() - 1);
      
      [usdRate, eurRate, gbpRate, jpyRate] = await Promise.all([
        getPTAXRate('USD', date),
        getPTAXRate('EUR', date),
        getPTAXRate('GBP', date),
        getPTAXRate('JPY', date),
      ]);
    }

    // If still no rates, try 3 days ago (for Monday after long weekend)
    if (usdRate === 0) {
      console.log("⏮️ Trying 3 days ago...");
      date.setDate(date.getDate() - 1);
      
      [usdRate, eurRate, gbpRate, jpyRate] = await Promise.all([
        getPTAXRate('USD', date),
        getPTAXRate('EUR', date),
        getPTAXRate('GBP', date),
        getPTAXRate('JPY', date),
      ]);
    }

    const rates: Record<string, number> = {
      USD: usdRate,
      EUR: eurRate,
      GBP: gbpRate,
      JPY: jpyRate,
      BTC: 0,
    };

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
    }

    // Validate we have rates
    if (rates.USD === 0) {
      throw new Error("Could not fetch PTAX rates from Banco Central");
    }

    console.log("💱 Final PTAX rates:", rates);

    return new Response(
      JSON.stringify({ 
        rates, 
        timestamp: new Date().toISOString(),
        source: "PTAX (Banco Central do Brasil) + CoinGecko",
        referenceDate: formatDateBCB(date)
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
