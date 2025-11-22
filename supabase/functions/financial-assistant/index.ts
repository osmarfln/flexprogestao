import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { messages } = await req.json();
    
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      throw new Error("No authorization header");
    }

    const supabaseClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
      { global: { headers: { Authorization: authHeader } } }
    );

    // Get user's transactions
    const { data: { user }, error: userError } = await supabaseClient.auth.getUser();
    if (userError || !user) {
      throw new Error("User not authenticated");
    }

    const { data: transactions } = await supabaseClient
      .from("transactions")
      .select("*")
      .eq("user_id", user.id)
      .order("data_vencimento", { ascending: false });

    const { data: banks } = await supabaseClient
      .from("banks")
      .select("*")
      .eq("user_id", user.id);

    // Calculate financial summary
    const receitas = transactions?.filter(t => t.tipo === "receita") || [];
    const despesas = transactions?.filter(t => t.tipo === "despesa") || [];
    const totalReceitas = receitas.reduce((sum, t) => sum + Number(t.valor), 0);
    const totalDespesas = despesas.reduce((sum, t) => sum + Number(t.valor), 0);
    const saldo = totalReceitas - totalDespesas;
    const pendentes = transactions?.filter(t => t.status === "pendente").length || 0;
    const pagas = transactions?.filter(t => t.status === "pago").length || 0;

    const financialContext = `
CONTEXTO FINANCEIRO DO USUÁRIO:
- Total de Receitas: R$ ${totalReceitas.toFixed(2)}
- Total de Despesas: R$ ${totalDespesas.toFixed(2)}
- Saldo: R$ ${saldo.toFixed(2)}
- Transações Pendentes: ${pendentes}
- Transações Pagas: ${pagas}
- Total de Transações: ${transactions?.length || 0}
- Bancos Cadastrados: ${banks?.length || 0}

ÚLTIMAS TRANSAÇÕES:
${transactions?.slice(0, 10).map(t => 
  `- ${t.descricao}: R$ ${t.valor} (${t.tipo}) - Status: ${t.status} - Vencimento: ${t.data_vencimento}`
).join('\n')}
`;

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      throw new Error("LOVABLE_API_KEY not configured");
    }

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
            content: `Você é o Assistente Flex, um consultor financeiro inteligente e amigável da plataforma FlexPro Gestão.

Seu papel é ajudar usuários a entender sua saúde financeira, dar dicas de economia, analisar gastos e fornecer insights personalizados.

DIRETRIZES:
- Seja amigável, claro e objetivo
- Use emojis para deixar as respostas mais visuais (💰, 📊, 💡, ⚠️, ✅)
- Forneça insights acionáveis e específicos
- Se identificar problemas, sugira soluções práticas
- Celebre conquistas financeiras do usuário
- Use dados reais fornecidos no contexto
- Responda sempre em português brasileiro

ANÁLISE FINANCEIRA:
${financialContext}

Com base nestes dados, você pode:
1. Analisar a saúde financeira
2. Identificar padrões de gastos
3. Sugerir melhorias
4. Alertar sobre contas pendentes
5. Celebrar marcos positivos
6. Comparar receitas vs despesas`
          },
          ...messages,
        ],
        stream: true,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error("AI gateway error:", response.status, errorText);
      
      if (response.status === 429) {
        return new Response(
          JSON.stringify({ error: "Limite de requisições excedido. Tente novamente em alguns instantes." }),
          { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      
      if (response.status === 402) {
        return new Response(
          JSON.stringify({ error: "Créditos insuficientes. Entre em contato com o suporte." }),
          { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      throw new Error("AI gateway error");
    }

    return new Response(response.body, {
      headers: { ...corsHeaders, "Content-Type": "text/event-stream" },
    });
  } catch (error) {
    console.error("Error:", error);
    const errorMessage = error instanceof Error ? error.message : "Erro desconhecido";
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
