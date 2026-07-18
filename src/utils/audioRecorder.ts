export interface StartRecordingOptions {
  onSilence?: () => void;
  silenceThreshold?: number; // 0-1 (RMS)
  silenceDurationMs?: number; // how long silence must last
  minSpeechMs?: number; // require at least this much speech before triggering
  onLevel?: (level: number) => void; // 0-1 realtime volume
}

export function getPermissionInstructions(): string {
  if (typeof navigator === 'undefined') {
    return 'Permissão do microfone bloqueada. Habilite o microfone nas configurações do navegador e recarregue a página.';
  }
  const ua = navigator.userAgent || '';
  const isIOS = /iPad|iPhone|iPod/.test(ua) || (ua.includes('Mac') && 'ontouchend' in document);
  const isAndroid = /Android/i.test(ua);
  const isStandalone = window.matchMedia?.('(display-mode: standalone)').matches
    || (window.navigator as any).standalone === true;

  if (isStandalone) {
    if (isIOS) {
      return 'Microfone bloqueado. Abra os Ajustes do iPhone → role até "Flex Pro Gestão" → toque em Microfone → Permitir. Depois volte ao app.';
    }
    if (isAndroid) {
      return 'Microfone bloqueado. Abra Ajustes do Android → Apps → Flex Pro Gestão → Permissões → Microfone → Permitir. Depois volte ao app.';
    }
    return 'Microfone bloqueado. Abra as permissões do app no sistema e ative o Microfone.';
  }

  if (isIOS) {
    return 'Microfone bloqueado no Safari. Vá em Ajustes do iPhone → Safari → Microfone → "Perguntar" ou "Permitir". Depois recarregue a página. Se aparecer "aA" na barra, toque nele → Configurações do Site → Microfone → Permitir.';
  }
  if (isAndroid) {
    return 'Microfone bloqueado. Toque nos 3 pontinhos ⋮ do Chrome (canto superior direito) → Configurações do site → Microfone → Permitir. Depois recarregue a página.';
  }
  return 'Permissão do microfone bloqueada. Clique no ícone 🔒 (ou câmera bloqueada 🎤) à esquerda do endereço, permita o Microfone e recarregue a página.';
}


export class AudioRecorder {
  private mediaRecorder: MediaRecorder | null = null;
  private audioChunks: Blob[] = [];
  private stream: MediaStream | null = null;
  private startTime: number = 0;
  private mimeType: string = 'audio/webm;codecs=opus';
  private vadContext: AudioContext | null = null;
  private vadRaf: number | null = null;
  private silenceTriggered = false;

  async startRecording(options: StartRecordingOptions = {}): Promise<void> {
    // Pré-checagem: contexto seguro
    if (!window.isSecureContext) {
      throw new Error('O microfone só funciona em HTTPS. Abra o app pelo endereço https://');
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error('Seu navegador não suporta gravação de áudio. Use Chrome, Edge, Safari ou Firefox atualizado.');
    }

    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          sampleRate: 48000,
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });

      const mimeType = MediaRecorder.isTypeSupported('audio/wav')
        ? 'audio/wav'
        : 'audio/webm;codecs=opus';

      this.mimeType = mimeType;
      this.mediaRecorder = new MediaRecorder(this.stream, { mimeType });
      this.audioChunks = [];
      this.startTime = Date.now();

      this.mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          this.audioChunks.push(event.data);
        }
      };

      this.mediaRecorder.start();

      // Voice Activity Detection: auto-stop when user stops speaking
      if (options.onSilence || options.onLevel) {
        this.startVAD(options);
      }
    } catch (error: any) {
      console.error('Erro ao iniciar gravação:', error);
      const name = error?.name || '';
      if (name === 'NotAllowedError' || name === 'SecurityError') {
        throw new Error(getPermissionInstructions());
      }
      if (name === 'NotFoundError' || name === 'OverconstrainedError') {
        throw new Error('Nenhum microfone encontrado no dispositivo.');
      }
      if (name === 'NotReadableError') {
        throw new Error('O microfone está sendo usado por outro aplicativo. Feche-o e tente novamente.');
      }
      throw new Error('Não foi possível acessar o microfone. Verifique as permissões do navegador.');
    }
  }

  async stopRecording(): Promise<{ audio: string; mimeType: string; duration: number; valid: boolean; error?: string }> {
    return new Promise((resolve, reject) => {
      if (!this.mediaRecorder) {
        reject(new Error('Gravação não iniciada'));
        return;
      }

      this.mediaRecorder.onstop = async () => {
        try {
          const duration = (Date.now() - this.startTime) / 1000; // em segundos
          
          // Validação 1: Duração mínima (mais permissivo para uso "instantâneo")
          if (duration < 0.6) {
            resolve({
              audio: '',
              mimeType: '',
              duration,
              valid: false,
              error: 'Áudio muito curto'
            });
            this.cleanup();
            return;
          }

          const audioBlob = new Blob(this.audioChunks, { type: this.mimeType });
          
          // Validação 2: Tamanho mínimo do arquivo (mais permissivo)
          if (audioBlob.size < 2000) { // menos de 2KB
            resolve({
              audio: '',
              mimeType: '',
              duration,
              valid: false,
              error: 'Nenhum áudio detectado'
            });
            this.cleanup();
            return;
          }

          // Validação 3: Verificar se há silêncio (áudio vazio)
          try {
            const arrayBuffer = await audioBlob.arrayBuffer();
            const audioContext = new AudioContext();
            const audioBuffer = await audioContext.decodeAudioData(arrayBuffer);
            const channelData = audioBuffer.getChannelData(0);
            
            // Calcular volume máximo
            let maxVolume = 0;
            for (let i = 0; i < channelData.length; i++) {
              maxVolume = Math.max(maxVolume, Math.abs(channelData[i]));
            }
            
            await audioContext.close();

            if (maxVolume < 0.01) {
              resolve({
                audio: '',
                mimeType: '',
                duration,
                valid: false,
                error: 'Nenhum som detectado, verifique o microfone'
              });
              this.cleanup();
              return;
            }
          } catch (validationError) {
            console.warn('Aviso: não foi possível validar volume do áudio:', validationError);
            // Continuar mesmo se a validação falhar
          }

          // Converter para WAV PCM 16-bit quando possível
          const outputBlob = await this.convertToWav(audioBlob);
          const outputMimeType = outputBlob.type || this.mimeType;
          const reader = new FileReader();
          
          reader.readAsDataURL(outputBlob);
          reader.onloadend = () => {
            const base64Audio = reader.result as string;
            const base64Data = base64Audio.split(',')[1];
            
            this.cleanup();
            
            resolve({
              audio: base64Data,
              mimeType: outputMimeType,
              duration,
              valid: true
            });
          };
          
          reader.onerror = () => {
            reject(new Error('Erro ao converter áudio'));
          };
        } catch (error) {
          reject(error);
        }
      };

      this.mediaRecorder.stop();
    });
  }

  private async convertToWav(blob: Blob): Promise<Blob> {
    try {
      const arrayBuffer = await blob.arrayBuffer();
      const audioContext = new AudioContext({ sampleRate: 48000 });
      const audioBuffer = await audioContext.decodeAudioData(arrayBuffer);
      
      // Converter para PCM 16-bit WAV
      const numberOfChannels = 1;
      const sampleRate = 48000;
      const format = 1; // PCM
      const bitDepth = 16;
      
      const length = audioBuffer.length * numberOfChannels * 2;
      const buffer = new ArrayBuffer(44 + length);
      const view = new DataView(buffer);
      
      // WAV header
      const writeString = (offset: number, string: string) => {
        for (let i = 0; i < string.length; i++) {
          view.setUint8(offset + i, string.charCodeAt(i));
        }
      };
      
      writeString(0, 'RIFF');
      view.setUint32(4, 36 + length, true);
      writeString(8, 'WAVE');
      writeString(12, 'fmt ');
      view.setUint32(16, 16, true); // fmt chunk size
      view.setUint16(20, format, true);
      view.setUint16(22, numberOfChannels, true);
      view.setUint32(24, sampleRate, true);
      view.setUint32(28, sampleRate * numberOfChannels * bitDepth / 8, true);
      view.setUint16(32, numberOfChannels * bitDepth / 8, true);
      view.setUint16(34, bitDepth, true);
      writeString(36, 'data');
      view.setUint32(40, length, true);
      
      // Escrever dados PCM
      const channelData = audioBuffer.getChannelData(0);
      let offset = 44;
      for (let i = 0; i < channelData.length; i++) {
        const sample = Math.max(-1, Math.min(1, channelData[i]));
        const int16 = sample < 0 ? sample * 0x8000 : sample * 0x7FFF;
        view.setInt16(offset, int16, true);
        offset += 2;
      }
      
      await audioContext.close();
      
      return new Blob([buffer], { type: 'audio/wav' });
    } catch (error) {
      console.error('Erro ao converter para WAV:', error);
      // Se falhar, retornar blob original
      return blob;
    }
  }

  isRecording(): boolean {
    return this.mediaRecorder?.state === 'recording';
  }

  getRecordingDuration(): number {
    if (!this.startTime) return 0;
    return (Date.now() - this.startTime) / 1000;
  }

  private startVAD(options: StartRecordingOptions) {
    const threshold = options.silenceThreshold ?? 0.015;
    const silenceDurationMs = options.silenceDurationMs ?? 1500;
    const minSpeechMs = options.minSpeechMs ?? 800;

    try {
      const AC: typeof AudioContext = (window as any).AudioContext || (window as any).webkitAudioContext;
      const ctx = new AC();
      this.vadContext = ctx;
      const source = ctx.createMediaStreamSource(this.stream!);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 2048;
      source.connect(analyser);
      const buf = new Float32Array(analyser.fftSize);
      let speechStart = 0;
      let silenceStart = 0;
      this.silenceTriggered = false;

      const tick = () => {
        if (!this.vadContext || this.silenceTriggered) return;
        analyser.getFloatTimeDomainData(buf);
        let sum = 0;
        for (let i = 0; i < buf.length; i++) sum += buf[i] * buf[i];
        const rms = Math.sqrt(sum / buf.length);
        options.onLevel?.(Math.min(1, rms * 6));

        const now = Date.now();
        if (rms > threshold) {
          if (!speechStart) speechStart = now;
          silenceStart = 0;
        } else if (speechStart && now - speechStart > minSpeechMs) {
          if (!silenceStart) silenceStart = now;
          else if (now - silenceStart > silenceDurationMs) {
            this.silenceTriggered = true;
            options.onSilence?.();
            return;
          }
        }
        this.vadRaf = requestAnimationFrame(tick);
      };
      this.vadRaf = requestAnimationFrame(tick);
    } catch (e) {
      console.warn('VAD indisponível:', e);
    }
  }

  private stopVAD() {
    if (this.vadRaf) cancelAnimationFrame(this.vadRaf);
    this.vadRaf = null;
    if (this.vadContext) {
      this.vadContext.close().catch(() => {});
      this.vadContext = null;
    }
  }

  private cleanup() {
    this.stopVAD();
    if (this.stream) {
      this.stream.getTracks().forEach(track => track.stop());
      this.stream = null;
    }
    this.mediaRecorder = null;
    this.audioChunks = [];
    this.startTime = 0;
  }
}
