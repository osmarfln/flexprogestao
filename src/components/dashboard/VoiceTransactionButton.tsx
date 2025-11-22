import { useState, useEffect } from "react";
import { Mic, MicOff, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { AudioRecorder } from "@/utils/audioRecorder";
import { supabase } from "@/integrations/supabase/client";
import { TransactionPreviewDialog } from "./TransactionPreviewDialog";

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
  const [recorder] = useState(() => new AudioRecorder());
  const [recordingTime, setRecordingTime] = useState(0);
  const [transcription, setTranscription] = useState("");
  const [transactionData, setTransactionData] = useState<TransactionData | null>(null);

  // Timer para mostrar tempo de gravação
  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (state === 'recording') {
      interval = setInterval(() => {
        setRecordingTime(recorder.getRecordingDuration());
      }, 100);
    } else {
      setRecordingTime(0);
    }
    return () => clearInterval(interval);
  }, [state, recorder]);

  const handleVoiceCommand = async () => {
    if (state === 'recording') {
      // Parar gravação e processar
      try {
        setState('processing');
        toast.info('Processando áudio...', { duration: 2000 });

        const result = await recorder.stopRecording();
        
        console.log("🎤 Gravação concluída, duração:", result.duration, "s");
        
        // Validar qualidade do áudio
        if (!result.valid) {
          console.error("❌ Áudio inválido:", result.error);
          toast.error('Áudio inválido', {
            description: result.error || 'Tente novamente com um áudio mais claro',
          });
          setState('idle');
          return;
        }

        console.log("📤 Enviando áudio para processamento...");

        // Enviar para edge function
        const { data, error } = await supabase.functions.invoke('voice-transaction', {
          body: { audio: result.audio }
        });

        if (error) {
          console.error("❌ Erro do edge function:", error);
          throw error;
        }

        if (!data || !data.success) {
          console.error("❌ Resposta inválida:", data);
          throw new Error(data?.error || 'Erro ao processar áudio');
        }

        console.log('✅ Transcrição:', data.transcription);
        console.log('✅ Dados extraídos:', data.data);

        // Mostrar preview para confirmação
        setTranscription(data.transcription);
        setTransactionData(data.data);
        setState('preview');

      } catch (error: any) {
        console.error('❌ Erro ao processar comando de voz:', error);
        toast.error('Erro ao processar comando', {
          description: error.message || 'Tente novamente',
        });
        setState('idle');
      }
    } else if (state === 'idle') {
      // Iniciar gravação
      try {
        await recorder.startRecording();
        setState('recording');
        toast.info('🎤 Gravando... Fale seu comando!', {
          description: 'Toque novamente para parar',
          duration: 3000,
        });

        // Auto-stop após 10 segundos
        setTimeout(() => {
          if (recorder.isRecording()) {
            handleVoiceCommand();
          }
        }, 10000);

      } catch (error: any) {
        console.error('❌ Erro ao iniciar gravação:', error);
        toast.error('Erro ao acessar microfone', {
          description: error.message,
        });
      }
    }
  };

  const handleConfirmTransaction = async () => {
    if (!transactionData) return;

    try {
      setState('processing');

      // Pegar o user_id
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Usuário não autenticado');

      // Criar transação no banco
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

      // Atualizar lista
      onTransactionCreated();

      // Resetar estado após 2s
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
    // Aguardar um momento antes de iniciar nova gravação
    setTimeout(() => handleVoiceCommand(), 300);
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
      case 'success':
        return <Mic className="h-6 w-6" />;
      default:
        return <Mic className="h-6 w-6" />;
    }
  };

  return (
    <>
      {/* Botão de gravação */}
      <Button
        onClick={handleVoiceCommand}
        disabled={state === 'processing' || state === 'preview'}
        className={`fixed bottom-6 right-6 h-16 w-16 rounded-full shadow-xl transition-all duration-300 hover:scale-110 z-50 ${getButtonStyle()}`}
        size="icon"
      >
        {getIcon()}
      </Button>

      {/* Feedback visual durante gravação */}
      {state === 'recording' && (
        <div className="fixed bottom-24 right-6 bg-red-500/95 text-white px-4 py-3 rounded-lg shadow-xl animate-in slide-in-from-bottom-2 z-50">
          <div className="flex items-center gap-3">
            {/* Barras animadas de volume */}
            <div className="flex gap-1">
              <div className="w-1 h-4 bg-white animate-pulse rounded-full" />
              <div className="w-1 h-6 bg-white animate-pulse rounded-full" style={{ animationDelay: '75ms' }} />
              <div className="w-1 h-8 bg-white animate-pulse rounded-full" style={{ animationDelay: '150ms' }} />
              <div className="w-1 h-6 bg-white animate-pulse rounded-full" style={{ animationDelay: '225ms' }} />
              <div className="w-1 h-4 bg-white animate-pulse rounded-full" style={{ animationDelay: '300ms' }} />
            </div>
            
            {/* Timer */}
            <div className="flex flex-col">
              <span className="font-mono text-lg font-bold">{recordingTime.toFixed(1)}s</span>
              <span className="text-xs opacity-90">Gravando...</span>
            </div>
          </div>
          <p className="text-xs mt-2 opacity-90">Toque no botão para parar</p>
        </div>
      )}

      {/* Dialog de preview/confirmação */}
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
