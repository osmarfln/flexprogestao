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
    console.log("🚀 Currency rates function called");
    
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      throw new Error("LOVABLE_API_KEY not configured");
    }

    const currentDate = new Date().toLocaleDateString('pt-BR');
    console.log("📅 Current date:", currentDate);

    console.log("🔑 Calling Lovable AI Gateway...");
    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          {
            role: "system",
            content: `Você é um assistente especializado em cotações de moedas. 
Forneça cotações atualizadas e realistas baseadas no mercado financeiro atual (${currentDate}).

IMPORTANTE: 
- Retorne APENAS um objeto JSON válido
- Não inclua texto explicativo antes ou depois do JSON
- Use valores realistas do mercado atual
- Formato exato: {"USD": valor, "EUR": valor, "GBP": valor, "JPY": valor, "BTC": valor}
- Valores em BRL (Real Brasileiro)`
          },
          {
            role: "user",
            content: `Forneça as cotações atuais (${currentDate}) em relação ao Real Brasileiro (BRL) para: USD (Dólar Americano), EUR (Euro), GBP (Libra Esterlina), JPY (Iene Japonês), BTC (Bitcoin). Retorne apenas um objeto JSON com os valores.`
          }
        ],
        temperature: 0.3,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error("AI gateway error:", response.status, errorText);
      
      if (response.status === 429) {
        return new Response(
          JSON.stringify({ error: "Limite de requisições excedido" }),
          { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      
      if (response.status === 402) {
        return new Response(
          JSON.stringify({ error: "Créditos insuficientes" }),
          { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      throw new Error("AI gateway error");
    }

    const data = await response.json();
    const content = data.choices?.[0]?.message?.content;

    console.log("✅ AI response received:", {
      hasContent: !!content,
      contentLength: content?.length
    });

    if (!content) {
      throw new Error("No content in response");
    }

    console.log("📥 Raw AI response:", content);

    // Extract JSON more robustly
    let rates;
    try {
      // First, try to parse directly (if AI returns pure JSON)
      rates = JSON.parse(content);
      console.log("✅ JSON parsed directly");
    } catch {
      // If that fails, try extracting with improved regex
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        console.error("❌ No JSON found in response");
        throw new Error("No JSON found in response");
      }
      console.log("📋 JSON extracted with regex:", jsonMatch[0]);
      rates = JSON.parse(jsonMatch[0]);
    }

    console.log("💱 Processed rates:", rates);

    return new Response(
      JSON.stringify({ rates, timestamp: new Date().toISOString() }),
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
