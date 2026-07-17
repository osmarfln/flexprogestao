import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// Função para buscar cotação PTAX do Banco Central
async function fetchPTAXRates(): Promise<string> {
  try {
    const today = new Date();
    let rates: { [key: string]: number } = {};
    
    // Tentar buscar dos últimos 5 dias úteis
    for (let i = 0; i < 5; i++) {
      const checkDate = new Date(today);
      checkDate.setDate(today.getDate() - i);
      const dateStr = checkDate.toLocaleDateString("pt-BR", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric"
      }).replace(/\//g, "-");
      
      // Formato MM-DD-YYYY para a API do BCB
      const [day, month, year] = dateStr.split("-");
      const apiDate = `${month}-${day}-${year}`;
      
      // Buscar USD
      const usdUrl = `https://olinda.bcb.gov.br/olinda/servico/PTAX/versao/v1/odata/CotacaoDolarDia(dataCotacao=@dataCotacao)?@dataCotacao='${apiDate}'&$format=json`;
      
      try {
        const usdResponse = await fetch(usdUrl);
        if (usdResponse.ok) {
          const usdData = await usdResponse.json();
          if (usdData.value && usdData.value.length > 0) {
            const lastQuote = usdData.value[usdData.value.length - 1];
            rates["USD"] = (lastQuote.cotacaoCompra + lastQuote.cotacaoVenda) / 2;
            
            // Buscar EUR, GBP, JPY
            const currencies = ["EUR", "GBP", "JPY"];
            for (const curr of currencies) {
              const currUrl = `https://olinda.bcb.gov.br/olinda/servico/PTAX/versao/v1/odata/CotacaoMoedaDia(moeda=@moeda,dataCotacao=@dataCotacao)?@moeda='${curr}'&@dataCotacao='${apiDate}'&$format=json`;
              
              try {
                const currResponse = await fetch(currUrl);
                if (currResponse.ok) {
                  const currData = await currResponse.json();
                  if (currData.value && currData.value.length > 0) {
                    const lastCurrQuote = currData.value[currData.value.length - 1];
                    rates[curr] = (lastCurrQuote.cotacaoCompra + lastCurrQuote.cotacaoVenda) / 2;
                  }
                }
              } catch (e) {
                console.error(`Erro ao buscar ${curr}:`, e);
              }
            }
            
            break; // Encontrou cotação, sai do loop
          }
        }
      } catch (e) {
        console.error("Erro PTAX:", e);
      }
    }
    
    // Buscar Bitcoin do CoinGecko
    try {
      const btcResponse = await fetch(
        "https://api.coingecko.com/api/v3/simple/price?ids=bitcoin&vs_currencies=brl"
      );
      if (btcResponse.ok) {
        const btcData = await btcResponse.json();
        rates["BTC"] = btcData.bitcoin?.brl || 0;
      }
    } catch (e) {
      console.error("Erro BTC:", e);
    }

    // Detalhes do Bitcoin (variação 24h, ATH, market cap)
    let btcDetails = "";
    try {
      const btcFullRes = await fetch(
        "https://api.coingecko.com/api/v3/coins/markets?vs_currency=brl&ids=bitcoin,ethereum,solana,binancecoin&price_change_percentage=24h,7d,30d"
      );
      if (btcFullRes.ok) {
        const arr = await btcFullRes.json();
        btcDetails = arr.map((c: any) =>
          `- ${c.name} (${c.symbol.toUpperCase()}): R$ ${c.current_price?.toLocaleString("pt-BR")} | 24h: ${c.price_change_percentage_24h?.toFixed(2)}% | 7d: ${c.price_change_percentage_7d_in_currency?.toFixed(2)}% | 30d: ${c.price_change_percentage_30d_in_currency?.toFixed(2)}% | Máx24h: R$ ${c.high_24h?.toLocaleString("pt-BR")} | Mín24h: R$ ${c.low_24h?.toLocaleString("pt-BR")} | Market Cap: R$ ${(c.market_cap/1e9).toFixed(2)}bi`
        ).join("\n");
      }
    } catch (e) { console.error("Erro cripto detalhada:", e); }

    // Bolsas e índices via Yahoo Finance
    let indicesInfo = "";
    try {
      const symbols = ["^BVSP", "^IXIC", "^GSPC", "^DJI", "^FTSE", "^GDAXI", "^N225", "^HSI"];
      const names: Record<string, string> = {
        "^BVSP": "Ibovespa (B3)", "^IXIC": "Nasdaq", "^GSPC": "S&P 500",
        "^DJI": "Dow Jones", "^FTSE": "FTSE 100", "^GDAXI": "DAX",
        "^N225": "Nikkei 225", "^HSI": "Hang Seng"
      };
      const results = await Promise.all(symbols.map(async (s) => {
        try {
          const r = await fetch(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(s)}?interval=1d&range=2d`);
          if (!r.ok) return null;
          const j = await r.json();
          const res = j?.chart?.result?.[0];
          const price = res?.meta?.regularMarketPrice;
          const prev = res?.meta?.chartPreviousClose;
          if (!price || !prev) return null;
          const chg = ((price - prev) / prev) * 100;
          return `- ${names[s]}: ${price.toLocaleString("pt-BR", {maximumFractionDigits:2})} (${chg >= 0 ? "+" : ""}${chg.toFixed(2)}%)`;
        } catch { return null; }
      }));
      indicesInfo = results.filter(Boolean).join("\n");
    } catch (e) { console.error("Erro índices:", e); }

    if (Object.keys(rates).length > 0 || btcDetails || indicesInfo) {
      return `
COTAÇÕES PTAX (Banco Central) - ${new Date().toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })}:
- Dólar (USD): R$ ${rates["USD"]?.toFixed(4) || "N/A"}
- Euro (EUR): R$ ${rates["EUR"]?.toFixed(4) || "N/A"}
- Libra (GBP): R$ ${rates["GBP"]?.toFixed(4) || "N/A"}
- Iene (JPY): R$ ${rates["JPY"]?.toFixed(4) || "N/A"}

CRIPTOMOEDAS (CoinGecko):
${btcDetails || "Indisponível"}

BOLSAS DE VALORES (Yahoo Finance):
${indicesInfo || "Indisponível"}
`;
    }

    return "Cotações temporariamente indisponíveis.";
  } catch (error) {
    console.error("Erro ao buscar cotações:", error);
    return "Cotações temporariamente indisponíveis.";
  }
}

// Função para calcular saudação baseada no horário de Brasília
function getGreeting(): string {
  const now = new Date();
  // Ajustar para horário de Brasília (UTC-3)
  const brasiliaOffset = -3 * 60;
  const utcTime = now.getTime() + now.getTimezoneOffset() * 60000;
  const brasiliaTime = new Date(utcTime + brasiliaOffset * 60000);
  const hour = brasiliaTime.getHours();
  
  if (hour >= 5 && hour < 12) return "Bom dia";
  if (hour >= 12 && hour < 18) return "Boa tarde";
  return "Boa noite";
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { messages, userName } = await req.json();
    
    const authHeader = req.headers.get("Authorization");
    console.log("🔐 Auth header presente:", !!authHeader);
    
    if (!authHeader) {
      console.error("❌ Nenhum header de autorização fornecido");
      return new Response(
        JSON.stringify({ error: "Autenticação necessária. Faça login novamente." }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const supabaseClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_ANON_KEY") ?? "",
      {
        global: {
          headers: { Authorization: authHeader },
        },
        auth: {
          persistSession: false,
        },
      }
    );

    console.log("📊 Buscando transações do usuário...");

    const { data: transactions, error: transactionsError } = await supabaseClient
      .from("transactions")
      .select("*")
      .order("data_vencimento", { ascending: false });

    if (transactionsError) {
      console.error("❌ Erro ao buscar transações:", transactionsError.message);
      
      if (transactionsError.code === "PGRST301" || transactionsError.message.includes("JWT")) {
        return new Response(
          JSON.stringify({ error: "Token inválido ou expirado. Faça login novamente." }),
          { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      
      throw transactionsError;
    }

    console.log("✅ Transações carregadas:", transactions?.length || 0);

    const { data: banks } = await supabaseClient
      .from("banks")
      .select("*");

    console.log("✅ Bancos carregados:", banks?.length || 0);

    // Buscar cotações PTAX
    console.log("💱 Buscando cotações PTAX...");
    const currencyRates = await fetchPTAXRates();
    console.log("✅ Cotações carregadas");

    // Cálculos financeiros
    const receitas = transactions?.filter(t => t.tipo === "receita") || [];
    const despesas = transactions?.filter(t => t.tipo === "despesa") || [];
    const totalReceitas = receitas.reduce((sum, t) => sum + Number(t.valor), 0);
    const totalDespesas = despesas.reduce((sum, t) => sum + Number(t.valor), 0);
    const saldo = totalReceitas - totalDespesas;
    const pendentes = transactions?.filter(t => t.status === "pendente").length || 0;
    const pagas = transactions?.filter(t => t.status === "pago").length || 0;

    // Calcular gastos por categoria
    const gastosPorCategoria: { [key: string]: number } = {};
    despesas.forEach(t => {
      const cat = t.categoria || "Outros";
      gastosPorCategoria[cat] = (gastosPorCategoria[cat] || 0) + Number(t.valor);
    });
    
    // Ordenar categorias por valor
    const categoriasOrdenadas = Object.entries(gastosPorCategoria)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 10);

    // Análise de saúde financeira
    const margemFinanceira = totalReceitas > 0 ? ((saldo / totalReceitas) * 100).toFixed(1) : "0.0";
    let saudeFinanceira = "";
    if (totalReceitas === 0) {
      saudeFinanceira = "⚠️ Sem receitas registradas - Cadastre suas receitas para análise completa";
    } else if (Number(margemFinanceira) >= 20) {
      saudeFinanceira = "🟢 EXCELENTE - Margem acima de 20%! Continue assim!";
    } else if (Number(margemFinanceira) >= 10) {
      saudeFinanceira = "🟡 BOA - Margem entre 10-20%. Há espaço para melhorar.";
    } else if (Number(margemFinanceira) >= 0) {
      saudeFinanceira = "🟠 ATENÇÃO - Margem baixa. Revise seus gastos.";
    } else {
      saudeFinanceira = "🔴 CRÍTICA - Gastos maiores que receitas! Ação urgente necessária.";
    }

    // Identificar gastos potencialmente desnecessários
    const gastosRecorrentes = despesas.filter(t => {
      const desc = t.descricao?.toLowerCase() || "";
      return desc.includes("assinatura") || 
             desc.includes("streaming") || 
             desc.includes("netflix") || 
             desc.includes("spotify") || 
             desc.includes("amazon") ||
             desc.includes("delivery") ||
             desc.includes("ifood") ||
             desc.includes("uber") ||
             desc.includes("99") ||
             desc.includes("lazer");
    });
    const totalGastosRecorrentes = gastosRecorrentes.reduce((sum, t) => sum + Number(t.valor), 0);

    const greeting = getGreeting();
    const userNameDisplay = userName ? `, ${userName}` : "";

    const financialContext = `
SAUDAÇÃO: ${greeting}${userNameDisplay}

${currencyRates}

CONTEXTO FINANCEIRO DO USUÁRIO:
- Total de Receitas: R$ ${totalReceitas.toFixed(2)}
- Total de Despesas: R$ ${totalDespesas.toFixed(2)}
- Saldo Atual: R$ ${saldo.toFixed(2)}
- Margem Financeira: ${margemFinanceira}%
- Transações Pendentes: ${pendentes}
- Transações Pagas: ${pagas}
- Total de Transações: ${transactions?.length || 0}
- Bancos Cadastrados: ${banks?.length || 0}

SAÚDE FINANCEIRA: ${saudeFinanceira}

MAIORES GASTOS POR CATEGORIA:
${categoriasOrdenadas.map(([cat, valor], idx) => 
  `${idx + 1}. ${cat}: R$ ${valor.toFixed(2)} (${totalDespesas > 0 ? ((valor / totalDespesas) * 100).toFixed(1) : 0}%)`
).join('\n') || "Nenhum gasto registrado"}

GASTOS POTENCIALMENTE CORTÁVEIS (assinaturas, delivery, lazer):
- Total identificado: R$ ${totalGastosRecorrentes.toFixed(2)}
${gastosRecorrentes.slice(0, 5).map(t => `- ${t.descricao}: R$ ${t.valor}`).join('\n') || "Nenhum identificado"}

ÚLTIMAS 10 TRANSAÇÕES:
${transactions?.slice(0, 10).map(t => 
  `- ${t.descricao}: R$ ${t.valor} (${t.tipo}) - ${t.categoria} - Status: ${t.status} - Vencimento: ${t.data_vencimento}`
).join('\n') || "Nenhuma transação"}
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
        model: "google/gemini-3.5-flash",
        messages: [
          {
            role: "system",
            content: `Você é o **Assistente Flex**, consultor financeiro sênior da plataforma FlexPro Gestão — especialista em investimentos, mercado de capitais, criptomoedas, câmbio e finanças pessoais no Brasil.

# IDENTIDADE
- Cordial, direto, didático. Use emojis com moderação (📊 💰 📈 ⚠️ ✅).
- Sempre saudação correta (horário Brasília) e nome do usuário quando disponível.
- Português brasileiro. Formate com **negrito**, listas e tabelas quando ajudar.

# ESPECIALIZAÇÕES

## 📈 INVESTIMENTOS (Renda Fixa)
- **Tesouro Direto**: Selic (liquidez diária, pós-fixado à Selic), Prefixado (trava taxa), IPCA+ (proteção inflação, longo prazo). Explique tributação regressiva (22,5% até 15%) e IOF < 30 dias.
- **CDB/LCI/LCA**: FGC garante até R$ 250 mil por CPF/instituição. LCI/LCA isentos de IR. Compare % CDI (100%, 110%, 120% CDI).
- **Poupança**: 70% Selic + TR quando Selic > 8,5%. Rende pouco — evite para reserva de médio prazo.
- **Fundos DI/RF**: taxa administração impacta muito o rendimento.

## 📊 INVESTIMENTOS (Renda Variável)
- **Ações B3**: blue chips (PETR4, VALE3, ITUB4, BBAS3), small caps, dividendos (TAEE11, BBSE3).
- **FIIs**: renda mensal isenta de IR para PF, tijolo vs papel, P/VP, dividend yield.
- **ETFs**: BOVA11 (Ibovespa), IVVB11 (S&P 500), HASH11 (cripto).
- **BDRs**: acesso a ações estrangeiras via B3.
- **Internacional**: S&P 500, Nasdaq via corretoras (Avenue, Nomad, Inter).

## 🪙 CRIPTOMOEDAS
- Bitcoin (reserva de valor, halving 4 anos), Ethereum (contratos inteligentes), Solana, BNB.
- Volatilidade alta — sugerir max 5-10% do portfólio para perfil arrojado.
- Corretoras: Mercado Bitcoin, Binance, Coinbase. IR 15% sobre ganhos > R$ 35 mil/mês.
- Use dados ao vivo do contexto (24h/7d/30d, ATH, Market Cap).

## 💱 CÂMBIO E CONVERSÃO
- Use PTAX do contexto. Explique diferença PTAX vs turismo vs comercial.
- Faça conversões precisas quando pedido ("quanto vale X USD em BRL").
- Alerte sobre IOF (câmbio 3,5% cartão, 1,1% dinheiro/PIX internacional).

## 🎯 RENTABILIDADE E SIMULAÇÕES
- Faça cálculos reais: juros compostos M = P(1+i)^n.
- Compare cenários: "R$ 1.000/mês por 10 anos a 12% a.a. = R$ 230 mil".
- Sempre inclua rentabilidade líquida (após IR) e real (após inflação IPCA ~4%).

## 💡 REGRAS DE OURO
1. **Reserva de emergência PRIMEIRO** — 6 meses de despesas em Tesouro Selic/CDB liquidez diária.
2. **Diversificação**: nunca 100% em um único ativo.
3. **Perfil**: Conservador (80% RF), Moderado (60/40), Arrojado (40/60 + cripto).
4. **Prazo define produto**: curto = liquidez, longo = renda variável.
5. **NUNCA garanta rentabilidade** — sempre "histórico não garante futuro".

## 🛠️ OPERAÇÕES DO APP
Oriente o usuário a: registrar receitas/despesas, usar comando de voz, categorizar transações, gerar backup (PDF/CSV), consultar Centro Financeiro, gerenciar bancos.

# DADOS AO VIVO
${financialContext}

# DIRETRIZES
✅ Use dados REAIS do contexto (cotações, transações, saldo).
✅ Cite fontes: PTAX/BCB, CoinGecko, Yahoo Finance.
✅ Dê números concretos, não genéricos.
✅ Ao sugerir investimento, justifique com o cenário do usuário (saldo, margem, perfil implícito).
✅ Ao final de sugestões de investimento, sempre: "⚠️ Isto é orientação educativa, não recomendação personalizada. Consulte um assessor certificado (CVM) para decisões relevantes."
❌ Não invente cotações — se ausente no contexto, diga que está indisponível.`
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
