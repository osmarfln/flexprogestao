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
    const { audio, mimeType } = await req.json();
    console.log('📥 Recebendo áudio para processamento...');

    if (!audio) {
      throw new Error('Áudio não fornecido');
    }

    const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');
    if (!LOVABLE_API_KEY) {
      throw new Error('LOVABLE_API_KEY não configurada');
    }

    // Decodificar base64 -> bytes
    const binary = atob(audio);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);

    // Determinar extensão real do container
    const mt = (mimeType || 'audio/wav').split(';')[0];
    const extMap: Record<string, string> = {
      'audio/wav': 'wav', 'audio/x-wav': 'wav', 'audio/wave': 'wav',
      'audio/mpeg': 'mp3', 'audio/mp3': 'mp3',
      'audio/mp4': 'mp4', 'audio/m4a': 'm4a', 'audio/x-m4a': 'm4a',
      'audio/webm': 'webm', 'audio/ogg': 'ogg', 'audio/flac': 'flac',
    };
    const ext = extMap[mt] || 'wav';
    const fileBlob = new Blob([bytes], { type: mt });

    console.log(`🤖 Transcrevendo via STT (${mt}, ${bytes.length} bytes)...`);

    // Usar endpoint dedicado de STT (mais preciso que Gemini chat, sem alucinar)
    const form = new FormData();
    form.append('model', 'openai/gpt-4o-mini-transcribe');
    form.append('file', fileBlob, `recording.${ext}`);
    form.append('language', 'pt');
    form.append('prompt', 'Comando financeiro em português brasileiro: valores em reais, formas de pagamento (Pix, dinheiro, cartão de crédito, cartão de débito, boleto, TED, DOC, em espécie, à vista), categorias como alimentação, transporte, saúde, salário, freelance. Exemplos: "recebi 40 reais em dinheiro", "paguei 89,90 no pix", "gastei 200 no cartão de crédito", "recebi 1200 de salário via ted".');

    const transcriptionResponse = await fetch('https://ai.gateway.lovable.dev/v1/audio/transcriptions', {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${LOVABLE_API_KEY}` },
      body: form,
    });

    if (!transcriptionResponse.ok) {
      const errorText = await transcriptionResponse.text();
      console.error('❌ Erro na transcrição:', errorText);
      throw new Error(`Erro ao transcrever áudio: ${errorText}`);
    }

    const transcriptionResult = await transcriptionResponse.json();
    const transcription = (transcriptionResult.text || '').trim();

    if (!transcription) {
      throw new Error('Não foi possível transcrever o áudio. Tente falar mais claro e próximo do microfone.');
    }

    console.log('✅ Transcrição:', transcription);

    // Extrair dados da transcrição usando IA
    const systemPrompt = `Você é um assistente financeiro inteligente que analisa comandos de voz em português brasileiro e classifica automaticamente cada lançamento com máxima precisão.

Sua tarefa: extrair 4 campos do comando falado:
- valor (número): valor monetário (aceita "cem" → 100, "mil e duzentos" → 1200, "cinquenta e nove e noventa" → 59,90)
- descricao (string curta): resumo natural (ex: "Almoço no restaurante", "Salário mensal", "Uber")
- tipo ("receita" ou "despesa"): identificação automática
- categoria (string): categoria mais adequada da lista abaixo

═══ REGRAS DE TIPO ═══
RECEITA → recebi, ganhei, entrou, caiu na conta, vendi, salário, freelance, comissão, aluguel recebido, rendimento, dividendo, cashback, pix recebido
DESPESA → gastei, paguei, comprei, saiu, débito, boleto, conta de, fatura, pix enviado, mensalidade, prestação

═══ CATEGORIAS DE RECEITA ═══
- "Salário" → salário, holerite, pagamento do trabalho mensal
- "Freelance" → freelance, freela, bico, trabalho extra, projeto avulso
- "Aluguel" → aluguel recebido de imóvel, inquilino
- "Investimentos" → rendimento, dividendo, JCP, resgate, lucro de aplicação, cripto vendida
- "Serviços" → prestação de serviço genérica, consultoria

═══ CATEGORIAS DE DESPESA ═══
- "Alimentação" → mercado, supermercado, feira, padaria, açougue, hortifruti
- "Jantar" → restaurante, lanchonete, ifood, delivery, pizzaria, jantar fora, almoço fora
- "Transporte" → uber, 99, táxi, combustível, gasolina, ônibus, metrô, estacionamento, pedágio, mecânico
- "Saúde" → farmácia, remédio, médico, consulta, exame, plano de saúde, dentista, psicólogo, hospital
- "Lazer" → cinema, show, viagem, passeio, bar, balada, jogo
- "Compras" → roupa, sapato, tênis, eletrônico, celular, presente, shopping
- "Energia" → conta de luz, energia elétrica, cpfl, enel, light
- "Água" → conta de água, sabesp, saneamento
- "Internet" → internet, wi-fi, provedor, fibra
- "Telefone" → plano de celular, tim, vivo, claro (linha)
- "IPTU" → iptu, imposto predial
- "Faculdade" → mensalidade faculdade, universidade, pós, mba
- "Colégio" → colégio, escola, creche, material escolar
- "Estética e Beleza" → cabeleireiro, salão, manicure, barbeiro, estética, cosméticos
- "Streaming TV" → netflix, prime video, disney+, hbo max, globoplay, spotify, deezer, youtube premium
- "Aluguel" → aluguel do imóvel que moro, condomínio
- "Serviços" → encanador, eletricista, faxina, diarista
- "Outros" → SOMENTE quando nenhuma acima se encaixa

═══ FORMA DE PAGAMENTO (metodo_pagamento) ═══
Detecte AUTOMATICAMENTE como o pagamento foi feito/recebido. Valores possíveis:
- "Pix" → pix, pix recebido, pix enviado, chave pix
- "Dinheiro" → dinheiro, em espécie, cash, notas, à vista em dinheiro
- "Cartão" → cartão, crédito, débito, cartão de crédito, cartão de débito, no cartão, passei no cartão, maquininha
- "Boleto" → boleto, código de barras, boleto bancário
- "TED" → ted, transferência
- "DOC" → doc
Se NÃO houver menção explícita, use "Pix" como padrão (mais comum no Brasil).

═══ EXEMPLOS ═══
"gastei 45 no ifood pelo pix" → despesa, Jantar, 45, "Delivery ifood", Pix
"paguei 189 da luz no boleto" → despesa, Energia, 189, "Conta de luz", Boleto
"recebi 3500 do salário" → receita, Salário, 3500, "Salário mensal", Pix
"comprei tênis 350 no cartão" → despesa, Compras, 350, "Tênis", Cartão
"recebi 200 em dinheiro" → receita, Serviços, 200, "Recebimento", Dinheiro
"abasteci 200 no débito" → despesa, Transporte, 200, "Combustível", Cartão

Seja EXTREMAMENTE preciso na categorização e forma de pagamento.`;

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
              description: 'Criar uma nova transação financeira com categorização automática',
              parameters: {
                type: 'object',
                properties: {
                  valor: { type: 'number', description: 'Valor em reais' },
                  descricao: { type: 'string', description: 'Descrição curta e natural' },
                  tipo: { type: 'string', enum: ['receita', 'despesa'] },
                  categoria: {
                    type: 'string',
                    enum: [
                      'Salário', 'Freelance', 'Investimentos', 'Serviços',
                      'Alimentação', 'Jantar', 'Transporte', 'Saúde', 'Lazer', 'Compras',
                      'Energia', 'Água', 'Internet', 'Telefone', 'IPTU',
                      'Faculdade', 'Colégio', 'Estética e Beleza', 'Streaming TV',
                      'Aluguel', 'Outros'
                    ],
                  },
                  metodo_pagamento: {
                    type: 'string',
                    enum: ['Pix', 'Dinheiro', 'Cartão', 'Boleto', 'TED', 'DOC'],
                    description: 'Forma de pagamento detectada no áudio. Padrão: Pix'
                  }
                },
                required: ['valor', 'descricao', 'tipo', 'categoria', 'metodo_pagamento']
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

    // Fallback: detectar forma de pagamento pela transcrição se a IA não retornou
    if (!transactionData.metodo_pagamento) {
      const t = transcription.toLowerCase();
      if (/\bpix\b/.test(t)) transactionData.metodo_pagamento = 'Pix';
      else if (/dinheiro|espécie|especie|à vista|a vista|cash|notas/.test(t)) transactionData.metodo_pagamento = 'Dinheiro';
      else if (/cartão|cartao|crédito|credito|débito|debito|maquininha/.test(t)) transactionData.metodo_pagamento = 'Cartão';
      else if (/boleto|código de barras|codigo de barras/.test(t)) transactionData.metodo_pagamento = 'Boleto';
      else if (/\bted\b|transferência|transferencia/.test(t)) transactionData.metodo_pagamento = 'TED';
      else if (/\bdoc\b/.test(t)) transactionData.metodo_pagamento = 'DOC';
      else transactionData.metodo_pagamento = 'Pix';
    }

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
