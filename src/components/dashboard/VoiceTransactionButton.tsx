import { useState, useEffect, useRef } from "react";
import { Mic, MicOff, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { TransactionPreviewDialog } from "./TransactionPreviewDialog";
import { AudioRecorder, getPermissionInstructions } from "@/utils/audioRecorder";
import { SpeechRecognizer } from "@/utils/speechRecognition";

interface VoiceTransactionButtonProps {
  onTransactionCreated: () => void;
}

type RecordingState = 'idle' | 'recording' | 'processing' | 'preview' | 'success';

interface TransactionData {
  valor: number;
  descricao: string;
  tipo: 'receita' | 'despesa';
  categoria: string;
  metodo_pagamento?: string;
}

export const VoiceTransactionButton = ({ onTransactionCreated }: VoiceTransactionButtonProps) => {
  const [state, setState] = useState<RecordingState>('idle');
  const recorderRef = useRef<AudioRecorder | null>(null);
  const speechRef = useRef<SpeechRecognizer | null>(null);
  const [recordingTime, setRecordingTime] = useState(0);
  const [liveText, setLiveText] = useState("");
  const [transcription, setTranscription] = useState("");
  const [transactionData, setTransactionData] = useState<TransactionData | null>(null);

  useEffect(() => {
    let interval: any;
    if (state === 'recording') {
      const startTime = Date.now();
      interval = setInterval(() => {
        setRecordingTime((Date.now() - startTime) / 1000);
      }, 100);
    } else {
      setRecordingTime(0);
    }
    return () => clearInterval(interval);
  }, [state]);

  const startRecording = async () => {
    try {
      // Checagem proativa de permissão (Chrome/Edge/Android)
      try {
        // @ts-ignore - "microphone" é válido mas não está em todos os tipos
        const status = await navigator.permissions?.query({ name: 'microphone' as PermissionName });
        if (status?.state === 'denied') {
          toast.error('Microfone bloqueado', {
            description: getPermissionInstructions(),
            duration: 12000,
          });
          setState('idle');
          return;
        }
      } catch {
        // Safari/iOS não suporta permissions.query para microfone — segue direto
      }

      const recorder = new AudioRecorder();
      await recorder.startRecording({
        onSilence: () => {
          stopAndProcess();
        },
        silenceDurationMs: 1400,
        minSpeechMs: 700,
      });
      recorderRef.current = recorder;

      // Transcrição ao vivo (Web Speech API) — apenas visual, sem afetar o envio
      setLiveText("");
      try {
        const sr = new SpeechRecognizer();
        sr.startLive((text) => setLiveText(text));
        speechRef.current = sr;
      } catch {
        // Navegador sem Web Speech — só mostra "Ouvindo..."
      }

      setState('recording');
    } catch (error: any) {
      console.error('❌ Erro ao iniciar gravação:', error);
      toast.error('Não foi possível acessar o microfone', {
        description: error.message || 'Verifique as permissões do navegador',
        duration: 8000,
      });
      setState('idle');
    }
  };

  const stopAndProcess = async () => {
    const recorder = recorderRef.current;
    if (!recorder) {
      setState('idle');
      return;
    }
    try {
      setState('processing');
      speechRef.current?.abort();
      speechRef.current = null;
      const result = await recorder.stopRecording();
      recorderRef.current = null;

      if (!result.valid) {
        toast.error(result.error || 'Áudio inválido', {
          description: 'Tente novamente falando mais claramente',
        });
        setState('idle');
        return;
      }

      const { data, error } = await supabase.functions.invoke('voice-transaction', {
        body: { audio: result.audio, mimeType: result.mimeType },
      });

      if (error) throw error;
      if (!data?.success) throw new Error(data?.error || 'Falha ao processar áudio');

      setTranscription(data.transcription || '');
      setTransactionData(data.data);
      setState('preview');
    } catch (error: any) {
      console.error('❌ Erro ao processar áudio:', error);
      toast.error('Erro ao processar comando', {
        description: error.message || 'Tente novamente',
      });
      setState('idle');
    }
  };

  const handleVoiceCommand = () => {
    if (state === 'idle') {
      startRecording();
    } else if (state === 'recording') {
      stopAndProcess();
    }
  };

  const handleConfirmTransaction = async (finalData: TransactionData & { data?: string }) => {
    try {
      setState('processing');
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Usuário não autenticado');

      const dataStr = finalData.data || new Date().toISOString().split('T')[0];
      const { error: insertError } = await supabase
        .from('transactions')
        .insert({
          user_id: user.id,
          descricao: finalData.descricao,
          valor: finalData.valor,
          tipo: finalData.tipo,
          categoria: finalData.categoria,
          status: 'pago',
          data_vencimento: dataStr,
          payment_date: dataStr,
          method: finalData.metodo_pagamento || 'Pix',
        });

      if (insertError) throw insertError;

      setState('success');
      toast.success(
        `${finalData.tipo === 'receita' ? 'Receita' : 'Despesa'} criada!`,
        {
          description: `${finalData.descricao} - R$ ${finalData.valor.toFixed(2)} (${finalData.categoria})`,
          duration: 4000,
        }
      );

      onTransactionCreated();

      setTimeout(() => {
        setState('idle');
        setTranscription("");
        setTransactionData(null);
      }, 2000);
    } catch (error: any) {
      console.error('❌ Erro ao salvar transação:', error);
      toast.error('Erro ao salvar transação', { description: error.message || 'Tente novamente' });
      setState('idle');
    }
  };


  const handleCancelTransaction = () => {
    setState('idle');
    setTranscription("");
    setTransactionData(null);
    toast.info('Transação cancelada');
  };

  const handleRetryRecording = () => {
    setState('idle');
    setTranscription("");
    setTransactionData(null);
    setTimeout(() => startRecording(), 200);
  };

  const getButtonStyle = () => {
    switch (state) {
      case 'recording':
        return 'bg-gradient-to-tr from-red-600 to-red-400 shadow-[0_8px_30px_rgb(239,68,68,0.5)]';
      case 'processing':
        return 'bg-gradient-to-tr from-yellow-600 to-yellow-400 shadow-[0_8px_30px_rgb(234,179,8,0.4)]';
      case 'success':
        return 'bg-gradient-to-tr from-emerald-600 to-emerald-400 shadow-[0_8px_30px_rgb(16,185,129,0.5)]';
      default:
        return 'bg-gradient-to-tr from-blue-600 to-blue-400 shadow-[0_8px_30px_rgb(59,130,246,0.4)]';
    }
  };

  const getIcon = () => {
    switch (state) {
      case 'recording':
        return <MicOff className="h-5 w-5 sm:h-7 sm:w-7 text-white" />;
      case 'processing':
        return <Loader2 className="h-5 w-5 sm:h-7 sm:w-7 text-white animate-spin" />;
      default:
        return <Mic className="h-5 w-5 sm:h-7 sm:w-7 text-white" />;
    }
  };

  const getTooltipText = () => {
    switch (state) {
      case 'recording':
        return 'Ouvindo... toque para enviar agora';
      case 'processing':
        return 'Processando seu comando...';
      case 'success':
        return 'Transação criada!';
      default:
        return 'Toque e fale: "Gastei 50 no mercado"';
    }
  };

  const glowColor = state === 'recording' ? 'bg-red-500' : state === 'success' ? 'bg-emerald-500' : 'bg-blue-500';

  return (
    <>
      <div className="fixed bottom-20 right-4 sm:bottom-8 sm:right-8 flex items-center gap-4 group z-50">
        <div className="hidden sm:block bg-slate-900/90 backdrop-blur-md border border-slate-700 px-4 py-2.5 rounded-2xl shadow-2xl opacity-0 group-hover:opacity-100 transition-all duration-300 -translate-x-2 group-hover:translate-x-0 pointer-events-none">
          <p className="text-[10px] font-bold tracking-wide text-emerald-400 mb-0.5">ASSISTENTE FLEX</p>
          <p className="text-sm font-medium text-white whitespace-nowrap">{getTooltipText()}</p>
        </div>
        <button
          onClick={handleVoiceCommand}
          disabled={state === 'processing' || state === 'preview'}
          className="relative disabled:opacity-70 disabled:cursor-not-allowed"
          aria-label="Comando de voz"
        >
          <div className={`absolute inset-0 rounded-full blur-xl opacity-30 ${glowColor} ${state === 'recording' ? 'animate-ping' : 'animate-pulse'}`} />
          <div className={`relative z-10 w-12 h-12 sm:w-16 sm:h-16 rounded-full flex items-center justify-center hover:scale-110 transition-transform active:scale-95 opacity-85 hover:opacity-100 ${getButtonStyle()} ${state === 'recording' ? 'animate-pulse opacity-100' : ''}`}>
            {getIcon()}
          </div>
        </button>
      </div>

      {state === 'recording' && (
        <div className="fixed bottom-32 right-4 sm:bottom-28 sm:right-8 w-[calc(100%-2rem)] max-w-xs sm:max-w-sm bg-slate-900/95 backdrop-blur-md border border-red-500/40 text-white px-4 py-3 rounded-2xl shadow-2xl animate-in slide-in-from-bottom-2 z-50">
          <div className="flex items-center gap-3">
            <div className="flex items-end gap-1 h-8">
              <div className="w-1 h-3 bg-red-400 animate-pulse rounded-full" />
              <div className="w-1 h-6 bg-red-400 animate-pulse rounded-full" style={{ animationDelay: '75ms' }} />
              <div className="w-1 h-8 bg-red-400 animate-pulse rounded-full" style={{ animationDelay: '150ms' }} />
              <div className="w-1 h-5 bg-red-400 animate-pulse rounded-full" style={{ animationDelay: '225ms' }} />
              <div className="w-1 h-3 bg-red-400 animate-pulse rounded-full" style={{ animationDelay: '300ms' }} />
            </div>
            <div className="flex flex-col">
              <span className="font-mono text-lg font-bold text-white">{recordingTime.toFixed(1)}s</span>
              <span className="text-[10px] uppercase tracking-wider text-red-300">Ouvindo</span>
            </div>
          </div>
          <div className="mt-2 min-h-[40px] bg-slate-800/60 rounded-lg px-3 py-2 border border-slate-700">
            <p className="text-[10px] font-bold tracking-wide text-emerald-400 mb-0.5">TRANSCRIÇÃO AO VIVO</p>
            <p className="text-sm text-white leading-snug">
              {liveText || <span className="text-slate-500 italic">Fale agora...</span>}
            </p>
          </div>
          <p className="text-[10px] mt-2 text-slate-400">Envio automático ao parar • ou toque para enviar</p>
        </div>
      )}

      {transactionData && (
        <TransactionPreviewDialog
          open={state === 'preview'}
          transcription={transcription}
          data={transactionData}
          onConfirm={handleConfirmTransaction}
          onCancel={handleCancelTransaction}
          onRetry={handleRetryRecording}
        />
      )}
    </>
  );
};

