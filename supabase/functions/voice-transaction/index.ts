import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.38.4";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { audio } = await req.json();
    
    if (!audio) {
      throw new Error('Áudio não fornecido');
    }

    console.log('Processando áudio...');

    const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');
    if (!LOVABLE_API_KEY) {
      throw new Error('LOVABLE_API_KEY não configurada');
    }

    // Etapa 1: Transcrever áudio com Lovable AI (Gemini suporta áudio)
    const transcriptionPrompt = `Transcreva este áudio em português brasileiro. 
    O áudio contém um comando de transação financeira como "gastei 100 na janta" ou "comprei remédio 150".
    Retorne apenas a transcrição do texto, sem formatação adicional.`;

    console.log('Transcrevendo com Gemini...');

    const transcriptionResponse = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${LOVABLE_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'google/gemini-2.5-flash',
        messages: [
          {
            role: 'user',
            content: [
              { type: 'text', text: transcriptionPrompt },
              {
                type: 'audio',
                audio: audio // base64 audio
              }
            ]
          }
        ],
      }),
    });

    if (!transcriptionResponse.ok) {
      const errorText = await transcriptionResponse.text();
      console.error('Erro na transcrição:', errorText);
      throw new Error('Erro ao transcrever áudio');
    }

    const transcriptionData = await transcriptionResponse.json();
    const transcribedText = transcriptionData.choices[0].message.content;
    
    console.log('Texto transcrito:', transcribedText);

    // Etapa 2: Processar com IA usando tool calling
    const systemPrompt = `Você é um assistente que processa comandos de voz para criar transações financeiras.
Analise a frase e extraia as informações necessárias.

Categorias disponíveis: Alimentação, Transporte, Saúde, Lazer, Compras, Serviços, Salário, Freelance, Investimentos, Energia, Água, Internet, Telefone, IPTU, Faculdade, Colégio, Jantar, Estética e Beleza, Outros

Mapeamento inteligente:
- "janta", "almoço", "café", "restaurante", "lanche" → Jantar ou Alimentação
- "remédio", "farmácia", "médico", "consulta", "hospital" → Saúde
- "uber", "gasolina", "ônibus", "combustível", "taxi", "metrô" → Transporte
- "netflix", "cinema", "show", "jogo", "diversão" → Lazer
- "mercado", "supermercado", "feira" → Compras
- "luz", "energia", "energia elétrica" → Energia
- "água", "conta de água" → Água
- "internet", "wifi", "wi-fi" → Internet
- "celular", "telefone", "tim", "vivo", "claro" → Telefone
- "faculdade", "curso", "universidade" → Faculdade
- "colégio", "escola" → Colégio
- "salário", "pagamento", "recebi salário" → Salário
- "freelance", "freela", "bico" → Freelance
- "beleza", "salão", "cabelo", "unha", "estética" → Estética e Beleza

Determine automaticamente se é receita ou despesa baseado no contexto:
- Palavras como "gastei", "paguei", "comprei", "conta" → despesa
- Palavras como "recebi", "salário", "pagamento", "ganho" → receita`;

    console.log('Processando com IA...');

    const processingResponse = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${LOVABLE_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'google/gemini-2.5-flash',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: `Extraia os dados desta transação: "${transcribedText}"` }
        ],
        tools: [
          {
            type: 'function',
            function: {
              name: 'criar_transacao',
              description: 'Extrai dados estruturados de uma transação financeira',
              parameters: {
                type: 'object',
                properties: {
                  valor: {
                    type: 'number',
                    description: 'Valor da transação em reais'
                  },
                  descricao: {
                    type: 'string',
                    description: 'Descrição curta da transação'
                  },
                  tipo: {
                    type: 'string',
                    enum: ['receita', 'despesa'],
                    description: 'Tipo da transação'
                  },
                  categoria: {
                    type: 'string',
                    description: 'Categoria da transação'
                  }
                },
                required: ['valor', 'descricao', 'tipo', 'categoria']
              }
            }
          }
        ],
        tool_choice: { type: 'function', function: { name: 'criar_transacao' } }
      }),
    });

    if (!processingResponse.ok) {
      const errorText = await processingResponse.text();
      console.error('Erro no processamento:', errorText);
      throw new Error('Erro ao processar comando');
    }

    const processingData = await processingResponse.json();
    const toolCall = processingData.choices[0].message.tool_calls?.[0];
    
    if (!toolCall) {
      throw new Error('Não foi possível extrair dados da transação');
    }

    const transactionData = JSON.parse(toolCall.function.arguments);
    console.log('Dados extraídos:', transactionData);

    // Retornar dados para o frontend criar a transação
    return new Response(
      JSON.stringify({
        success: true,
        data: {
          valor: transactionData.valor,
          descricao: transactionData.descricao,
          tipo: transactionData.tipo,
          categoria: transactionData.categoria,
          transcricao: transcribedText
        }
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Erro na função:', error);
    const errorMessage = error instanceof Error ? error.message : 'Erro ao processar áudio';
    return new Response(
      JSON.stringify({ 
        error: errorMessage,
        success: false
      }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});
