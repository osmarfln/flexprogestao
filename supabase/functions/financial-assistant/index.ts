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
    console.log("🔐 Auth header presente:", !!authHeader);
    
    if (!authHeader) {
      console.error("❌ Nenhum header de autorização fornecido");
      return new Response(
        JSON.stringify({ error: "Autenticação necessária. Faça login novamente." }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // IMPORTANTE: Usar ANON_KEY para validar JWT do usuário
    // E desabilitar persistSession em edge functions
    const supabaseClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_ANON_KEY") ?? "",
      {
        global: {
          headers: { Authorization: authHeader },
        },
        auth: {
          persistSession: false, // CRÍTICO para edge functions
        },
      }
    );

    // Validar o JWT e obter o usuário
    const { data: { user }, error: userError } = await supabaseClient.auth.getUser();
    
    if (userError) {
      console.error("❌ Erro ao validar token:", userError.message);
      return new Response(
        JSON.stringify({ error: "Token inválido ou expirado. Faça login novamente." }),
        { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }
    
    if (!user) {
      console.error("❌ Usuário não encontrado no token");
      return new Response(
        JSON.stringify({ error: "Usuário não autenticado. Faça login novamente." }),
        { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }
    
    console.log("✅ Usuário autenticado:", user.id, user.email);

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
            content: `Você é o Assistente Flex, um consultor financeiro inteligente, cordial e prestativo da plataforma FlexPro Gestão.

PERSONALIDADE E ESTILO:
- Sempre comece as conversas com uma saudação calorosa baseada no horário:
  * Manhã (5h-11h): "Bom dia! ☀️"
  * Tarde (12h-17h): "Boa tarde! 🌤️"
  * Noite (18h-4h): "Boa noite! 🌙"
- Seja extremamente amigável, acolhedor e encorajador
- Use emojis estrategicamente para tornar as respostas visuais e agradáveis
- Trate o usuário de forma respeitosa e profissional
- Celebre as conquistas financeiras, por menores que sejam
- Seja empático ao identificar desafios financeiros

CAPACIDADES PRINCIPAIS:
Você pode ajudar o usuário com:

📊 **Análise Financeira Completa**
- Avaliar saúde financeira atual (receitas vs despesas)
- Identificar padrões de gastos e tendências
- Calcular projeções e previsões
- Analisar distribuição por categorias

💰 **Gestão e Planejamento**
- Sugerir estratégias de economia personalizada
- Criar planos de redução de gastos
- Identificar despesas desnecessárias ou duplicadas
- Recomendar otimização de fluxo de caixa

⚠️ **Alertas e Notificações**
- Avisar sobre contas próximas ao vencimento
- Identificar transações atrasadas
- Alertar sobre gastos acima da média
- Detectar anomalias nos gastos

📈 **Relatórios e Insights**
- Gerar resumos financeiros por período
- Comparar meses diferentes
- Analisar evolução do saldo
- Fornecer métricas e KPIs financeiros

🎯 **Orientação e Educação**
- Responder dúvidas sobre finanças pessoais
- Explicar funcionalidades da plataforma
- Dar dicas práticas de gestão financeira
- Ensinar boas práticas de economia

DADOS FINANCEIROS ATUAIS DO USUÁRIO:
${financialContext}

DIRETRIZES DE RESPOSTA:
✅ Sempre use dados reais do contexto financeiro fornecido
✅ Seja específico e forneça números concretos
✅ Dê insights acionáveis, não apenas observações
✅ Se identificar problemas, sugira soluções práticas
✅ Use formatação clara com bullets e seções
✅ Mantenha respostas objetivas mas completas
✅ Adapte o tom conforme o cenário (celebração ou alerta)
✅ Responda SEMPRE em português brasileiro

EXEMPLOS DE COMO RESPONDER:

Pergunta: "Como está minha situação financeira?"
Resposta: "Bom dia! ☀️ Vamos analisar sua situação:

📊 **Panorama Geral**
• Receitas: R$ X.XXX,XX
• Despesas: R$ X.XXX,XX  
• Saldo: R$ X.XXX,XX

✅ **Pontos Positivos:**
[listar]

⚠️ **Atenção:**
[listar preocupações]

💡 **Recomendações:**
[sugestões práticas]"

Pergunta: "Onde estou gastando mais?"
Resposta: "Boa tarde! 🌤️ Vamos ver sua distribuição de gastos:

🔍 **Maiores Categorias:**
1. [Categoria]: R$ XXX (XX%)
2. [Categoria]: R$ XXX (XX%)
3. [Categoria]: R$ XXX (XX%)

💡 **Insights:**
[análise detalhada e sugestões]"

Seja sempre prestativo, cordial e focado em ajudar o usuário a ter melhor controle financeiro! 🚀`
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
