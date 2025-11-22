import { useState } from "react";
import { Mic, MicOff, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { AudioRecorder } from "@/utils/audioRecorder";
import { supabase } from "@/integrations/supabase/client";

interface VoiceTransactionButtonProps {
  onTransactionCreated: () => void;
}

type RecordingState = 'idle' | 'recording' | 'processing' | 'success';

export const VoiceTransactionButton = ({ onTransactionCreated }: VoiceTransactionButtonProps) => {
  const [state, setState] = useState<RecordingState>('idle');
  const [recorder] = useState(() => new AudioRecorder());

  const handleVoiceCommand = async () => {
    if (state === 'recording') {
      // Parar gravação e processar
      try {
        setState('processing');
        toast.info('Processando áudio...', { duration: 2000 });

        const audioBase64 = await recorder.stopRecording();
        
        // Enviar para edge function
        const { data, error } = await supabase.functions.invoke('voice-transaction', {
          body: { audio: audioBase64 }
        });

        if (error) throw error;

        if (!data.success) {
          throw new Error(data.error || 'Erro ao processar áudio');
        }

        const transactionData = data.data;
        console.log('Dados da transação:', transactionData);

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
        setTimeout(() => setState('idle'), 2000);

      } catch (error: any) {
        console.error('Erro ao processar comando de voz:', error);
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
        toast.info('Gravando... Fale seu comando!', {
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
        console.error('Erro ao iniciar gravação:', error);
        toast.error('Erro ao acessar microfone', {
          description: error.message,
        });
      }
    }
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
    <Button
      onClick={handleVoiceCommand}
      disabled={state === 'processing'}
      className={`fixed bottom-6 right-6 h-16 w-16 rounded-full shadow-xl transition-all duration-300 hover:scale-110 z-50 ${getButtonStyle()}`}
      size="icon"
    >
      {getIcon()}
    </Button>
  );
};
