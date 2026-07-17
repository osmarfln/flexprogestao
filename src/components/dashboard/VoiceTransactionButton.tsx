import { useState, useEffect, useRef } from "react";
import { Mic, MicOff, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { TransactionPreviewDialog } from "./TransactionPreviewDialog";
import { AudioRecorder } from "@/utils/audioRecorder";

interface VoiceTransactionButtonProps {
  onTransactionCreated: () => void;
}

type RecordingState = 'idle' | 'recording' | 'processing' | 'preview' | 'success';

interface TransactionData {
  valor: number;
  descricao: string;
  tipo: 'receita' | 'despesa';
  categoria: string;
}

export const VoiceTransactionButton = ({ onTransactionCreated }: VoiceTransactionButtonProps) => {
  const [state, setState] = useState<RecordingState>('idle');
  const recorderRef = useRef<AudioRecorder | null>(null);
  const [recordingTime, setRecordingTime] = useState(0);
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
            description: 'Toque no cadeado 🔒 ao lado do endereço → Permissões → ative o Microfone e recarregue.',
            duration: 8000,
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
          // Auto-envio ao detectar fim da fala
          stopAndProcess();
        },
        silenceDurationMs: 1400,
        minSpeechMs: 700,
      });
      recorderRef.current = recorder;
      setState('recording');
      toast.info('🎤 Ouvindo...', {
        description: 'Fale o comando. Vou enviar sozinho quando você parar.',
        duration: 3000,
      });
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
        body: { audio: result.audio },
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

  const handleConfirmTransaction = async () => {
    if (!transactionData) return;
    try {
      setState('processing');
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Usuário não autenticado');

      const { error: insertError } = await supabase
        .from('transactions')
        .insert({
          user_id: user.id,
          descricao: transactionData.descricao,
          valor: transactionData.valor,
          tipo: transactionData.tipo,
          categoria: transactionData.categoria,
          status: 'pago',
          data_vencimento: new Date().toISOString().split('T')[0],
          payment_date: new Date().toISOString().split('T')[0],
        });

      if (insertError) throw insertError;

      setState('success');
      toast.success(
        `${transactionData.tipo === 'receita' ? 'Receita' : 'Despesa'} criada!`,
        {
          description: `${transactionData.descricao} - R$ ${transactionData.valor.toFixed(2)} (${transactionData.categoria})`,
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
      toast.error('Erro ao salvar transação', {
        description: error.message || 'Tente novamente',
      });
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
        return 'bg-red-500 hover:bg-red-600 animate-pulse shadow-lg shadow-red-500/50';
      case 'processing':
        return 'bg-yellow-500 hover:bg-yellow-600';
      case 'success':
        return 'bg-green-500 hover:bg-green-600';
      default:
        return 'bg-primary hover:bg-primary/90';
    }
  };

  const getIcon = () => {
    switch (state) {
      case 'recording':
        return <MicOff className="h-6 w-6" />;
      case 'processing':
        return <Loader2 className="h-6 w-6 animate-spin" />;
      default:
        return <Mic className="h-6 w-6" />;
    }
  };

  return (
    <>
      <Button
        onClick={handleVoiceCommand}
        disabled={state === 'processing' || state === 'preview'}
        className={`fixed bottom-6 right-6 h-16 w-16 rounded-full shadow-xl transition-all duration-300 hover:scale-110 z-50 ${getButtonStyle()}`}
        size="icon"
      >
        {getIcon()}
      </Button>

      {state === 'recording' && (
        <div className="fixed bottom-24 right-6 bg-red-500/95 text-white px-4 py-3 rounded-lg shadow-xl animate-in slide-in-from-bottom-2 z-50">
          <div className="flex items-center gap-3">
            <div className="flex gap-1">
              <div className="w-1 h-4 bg-white animate-pulse rounded-full" />
              <div className="w-1 h-6 bg-white animate-pulse rounded-full" style={{ animationDelay: '75ms' }} />
              <div className="w-1 h-8 bg-white animate-pulse rounded-full" style={{ animationDelay: '150ms' }} />
              <div className="w-1 h-6 bg-white animate-pulse rounded-full" style={{ animationDelay: '225ms' }} />
              <div className="w-1 h-4 bg-white animate-pulse rounded-full" style={{ animationDelay: '300ms' }} />
            </div>
            <div className="flex flex-col">
              <span className="font-mono text-lg font-bold">{recordingTime.toFixed(1)}s</span>
              <span className="text-xs opacity-90">Ouvindo...</span>
            </div>
          </div>
          <p className="text-xs mt-2 opacity-90">Envio automático ao parar de falar • ou toque para enviar agora</p>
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
