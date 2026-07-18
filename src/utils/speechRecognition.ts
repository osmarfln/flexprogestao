// Web Speech API para reconhecimento de voz no navegador
export class SpeechRecognizer {
  private recognition: any = null;
  private isListening = false;

  constructor() {
    // Verificar suporte ao Web Speech API
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    
    if (!SpeechRecognition) {
      throw new Error('Seu navegador não suporta reconhecimento de voz');
    }

    this.recognition = new SpeechRecognition();
    this.recognition.lang = 'pt-BR';
    this.recognition.continuous = true;
    this.recognition.interimResults = true;
    this.recognition.maxAlternatives = 1;
  }

  startLive(onUpdate: (text: string, isFinal: boolean) => void) {
    let finalText = '';
    this.recognition.onresult = (event: any) => {
      let interim = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const r = event.results[i];
        if (r.isFinal) finalText += r[0].transcript + ' ';
        else interim += r[0].transcript;
      }
      onUpdate((finalText + interim).trim(), !interim);
    };
    this.recognition.onerror = () => {};
    this.recognition.onend = () => { this.isListening = false; };
    try {
      this.recognition.start();
      this.isListening = true;
    } catch {}
  }

  async start(): Promise<string> {
    return new Promise((resolve, reject) => {
      if (this.isListening) {
        reject(new Error('Já está gravando'));
        return;
      }

      let transcript = '';
      let hasResult = false;

      this.recognition.onstart = () => {
        console.log('🎤 Reconhecimento de voz iniciado');
        this.isListening = true;
      };

      this.recognition.onresult = (event: any) => {
        // Pegar o resultado mais recente (pode vir como parcial no mobile)
        const lastResult = event.results[event.results.length - 1];
        const nextTranscript = lastResult?.[0]?.transcript ?? '';

        if (nextTranscript) {
          transcript = nextTranscript;
          hasResult = true;
          console.log('✅ Transcrição:', transcript);
          console.log('📊 Confiança:', lastResult?.[0]?.confidence);
        }
      };

      this.recognition.onerror = (event: any) => {
        console.error('❌ Erro no reconhecimento:', event.error);
        this.isListening = false;
        
        if (event.error === 'no-speech') {
          // Não é um erro fatal - apenas não detectou fala
          resolve('');
        } else if (event.error === 'not-allowed') {
          reject(new Error('Permissão de microfone negada'));
        } else if (event.error === 'aborted') {
          // Usuário cancelou
          resolve('');
        } else {
          reject(new Error(`Erro: ${event.error}`));
        }
      };

      this.recognition.onend = () => {
        console.log('🔴 Reconhecimento finalizado');
        this.isListening = false;
        
        // Sempre resolver, mesmo sem transcrição
        resolve(transcript);
      };

      try {
        this.recognition.start();
      } catch (error) {
        this.isListening = false;
        reject(error);
      }
    });
  }

  stop() {
    if (this.recognition && this.isListening) {
      this.recognition.stop();
    }
  }

  abort() {
    if (this.recognition && this.isListening) {
      this.recognition.abort();
      this.isListening = false;
    }
  }

  getIsListening(): boolean {
    return this.isListening;
  }
}
