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
    console.log('🎤 Recebendo áudio para transcrição...');

    if (!audio) {
      throw new Error('Áudio não fornecido');
    }

    const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');
    if (!LOVABLE_API_KEY) {
      throw new Error('LOVABLE_API_KEY não configurada');
    }

    // O áudio vem em base64. Usar o mimeType real para o modelo entender o formato.
    const safeMime = typeof mimeType === 'string' && mimeType.includes('/') ? mimeType : 'audio/wav';
    const audioDataUrl = `data:${safeMime};base64,${audio}`;

    console.log('🤖 Transcrevendo com Google Gemini...');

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
                text: 'Transcreva exatamente o que é dito neste áudio em português brasileiro. Responda APENAS com o texto transcrito, sem comentários, aspas ou formatação adicional. Se não conseguir entender, responda "Não entendi o áudio".'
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
      
      if (transcriptionResponse.status === 429) {
        return new Response(
          JSON.stringify({ error: 'Limite de requisições excedido. Tente novamente em alguns instantes.' }),
          { status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      
      throw new Error(`Erro ao transcrever áudio`);
    }

    const transcriptionResult = await transcriptionResponse.json();
    const transcription = transcriptionResult.choices?.[0]?.message?.content?.trim();
    
    if (!transcription) {
      throw new Error('Não foi possível transcrever o áudio');
    }
    
    console.log('✅ Transcrição:', transcription);

    return new Response(
      JSON.stringify({
        success: true,
        text: transcription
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
