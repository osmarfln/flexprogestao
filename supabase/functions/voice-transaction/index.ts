import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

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
    console.log('📥 Recebendo áudio para processamento...');

    if (!audio) {
      throw new Error('Áudio não fornecido');
    }

    const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');
    if (!LOVABLE_API_KEY) {
      throw new Error('LOVABLE_API_KEY não configurada');
    }

    // Decodificar áudio base64
    const binaryString = atob(audio);
    const bytes = new Uint8Array(binaryString.length);
    for (let i = 0; i < binaryString.length; i++) {
      bytes[i] = binaryString.charCodeAt(i);
    }

    console.log('🎤 Transcrevendo áudio com Google Gemini...');

    // Converter bytes para base64 data URL
    const base64Audio = btoa(String.fromCharCode(...bytes));
    const audioDataUrl = `data:audio/wav;base64,${base64Audio}`;

    // Transcrever usando Lovable AI (Google Gemini com suporte a áudio)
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
              {
                type: 'text',
                text: 'Transcreva exatamente o que é dito neste áudio em português. Responda APENAS com o texto transcrito, sem comentários ou formatação adicional.'
              },
              {
                type: 'audio_url',
                audio_url: {
                  url: audioDataUrl
                }
              }
            ]
          }
        ]
      }),
    });

    if (!transcriptionResponse.ok) {
      const errorText = await transcriptionResponse.text();
      console.error('❌ Erro na transcrição:', errorText);
      throw new Error(`Erro ao transcrever áudio: ${errorText}`);
    }

    const transcriptionResult = await transcriptionResponse.json();
    const transcription = transcriptionResult.choices?.[0]?.message?.content?.trim();
    
    if (!transcription) {
      throw new Error('Não foi possível transcrever o áudio');
    }
    
    console.log('✅ Transcrição:', transcription);

    // Extrair dados da transcrição usando IA
    const systemPrompt = `Você é um assistente financeiro que extrai informações de comandos de voz em português brasileiro.

Analise o texto e extraia:
- valor (número): valor monetário mencionado
- descricao (string): descrição curta da transação
- tipo (string): "receita" ou "despesa"
- categoria (string): uma das categorias: "Alimentação", "Transporte", "Saúde", "Lazer", "Educação", "Moradia", "Streaming TV", "Outros", "Salário", "Freelance", "Investimento"

Regras importantes:
1. Se o texto mencionar "gastei", "paguei", "comprei" = DESPESA
2. Se mencionar "recebi", "ganhei", "vendi" = RECEITA
3. Extraia o valor numérico (ex: "100 reais" → 100)
4. Use a descrição mais relevante do que foi dito
5. Categorize de forma inteligente baseado no contexto
6. Para streaming, Netflix, Prime Video, Disney+, HBO Max, etc → use "Streaming TV"

Exemplos:
- "gastei 100 reais no restaurante" → despesa, alimentação, R$100
- "recebi 500 de freelance" → receita, freelance, R$500
- "paguei 50 de uber" → despesa, transporte, R$50
- "paguei netflix 30 reais" → despesa, streaming TV, R$30`;

    const extractionResponse = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${LOVABLE_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'google/gemini-2.5-flash',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: transcription }
        ],
        tools: [
          {
            type: 'function',
            function: {
              name: 'criar_transacao',
              description: 'Criar uma nova transação financeira',
              parameters: {
                type: 'object',
                properties: {
                  valor: {
                    type: 'number',
                    description: 'Valor da transação em reais'
                  },
                  descricao: {
                    type: 'string',
                    description: 'Descrição da transação'
                  },
                  tipo: {
                    type: 'string',
                    enum: ['receita', 'despesa'],
                    description: 'Tipo da transação'
                  },
                  categoria: {
                    type: 'string',
                    enum: ['Alimentação', 'Transporte', 'Saúde', 'Lazer', 'Educação', 'Moradia', 'Streaming TV', 'Outros', 'Salário', 'Freelance', 'Investimento'],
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

    if (!extractionResponse.ok) {
      const errorText = await extractionResponse.text();
      console.error('❌ Erro IA:', errorText);
      throw new Error(`Erro ao processar transcrição: ${errorText}`);
    }

    const extractionResult = await extractionResponse.json();
    console.log('🤖 Resposta da IA:', JSON.stringify(extractionResult));

    const toolCall = extractionResult.choices?.[0]?.message?.tool_calls?.[0];
    if (!toolCall) {
      throw new Error('IA não conseguiu extrair dados da transcrição');
    }

    const transactionData = JSON.parse(toolCall.function.arguments);
    console.log('✅ Dados extraídos:', transactionData);

    return new Response(
      JSON.stringify({
        success: true,
        transcription,
        data: transactionData
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );

  } catch (error: any) {
    console.error('❌ Erro:', error);
    return new Response(
      JSON.stringify({
        success: false,
        error: error.message
      }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});
