import { useState, useEffect, useRef, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Loader2, Send, Sparkles, X, Mic, MicOff } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { AudioRecorder } from "@/utils/audioRecorder";

interface Message {
  role: "user" | "assistant";
  content: string;
}

export const ChatAssistant = ({ onClose }: { onClose: () => void }) => {
  const { session, user } = useAuth();
  const [userName, setUserName] = useState<string>("");
  const [isInitializing, setIsInitializing] = useState(true);

  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);

  const audioRecorderRef = useRef<AudioRecorder | null>(null);
  const stopTimeoutRef = useRef<number | null>(null);

  // Gerar saudação baseada no horário (horário de Brasília)
  const getGreeting = () => {
    const now = new Date();
    const brasiliaOffset = -3 * 60;
    const localOffset = now.getTimezoneOffset();
    const brasiliaTime = new Date(now.getTime() + (localOffset + brasiliaOffset) * 60000);
    const hour = brasiliaTime.getHours();
    
    if (hour >= 5 && hour < 12) return "Bom dia";
    if (hour >= 12 && hour < 18) return "Boa tarde";
    return "Boa noite";
  };

  const getGreetingEmoji = () => {
    const now = new Date();
    const brasiliaOffset = -3 * 60;
    const localOffset = now.getTimezoneOffset();
    const brasiliaTime = new Date(now.getTime() + (localOffset + brasiliaOffset) * 60000);
    const hour = brasiliaTime.getHours();
    
    if (hour >= 5 && hour < 12) return "☀️";
    if (hour >= 12 && hour < 18) return "🌤️";
    return "🌙";
  };

  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  // Buscar nome do usuário ao montar
  useEffect(() => {
    const fetchUserName = async () => {
      if (!user?.id) {
        setIsInitializing(false);
        return;
      }

      try {
        const { data: profile } = await supabase
          .from("profiles")
          .select("full_name")
          .eq("user_id", user.id)
          .single();

        if (profile?.full_name) {
          const firstName = profile.full_name.split(" ")[0];
          setUserName(firstName);
        }
      } catch (error) {
        console.error("Erro ao buscar nome:", error);
      } finally {
        setIsInitializing(false);
      }
    };

    fetchUserName();
  }, [user?.id]);

  // Definir mensagem inicial após carregar nome
  useEffect(() => {
    if (!isInitializing) {
      const greeting = getGreeting();
      const emoji = getGreetingEmoji();
      const nameGreeting = userName ? `, ${userName}` : "";
      
      setMessages([
        {
          role: "assistant",
          content: `${greeting}${nameGreeting}! ${emoji} Sou o Assistente Flex, seu consultor financeiro pessoal! 💼

Estou aqui para ajudar você com:

📊 **Cotação do Dia** - Dólar, Euro, Libra e Bitcoin (PTAX)
💰 **Onde Investir** - Orientações para melhor rentabilidade
📈 **Saúde Financeira** - Análise completa das suas finanças
⚠️ **Maiores Gastos** - Identifico onde você gasta mais
✂️ **Corte de Gastos** - Ajudo a reduzir despesas desnecessárias

🎤 **Dica:** Use o botão de microfone para falar comigo!

Como posso ajudar você hoje? 😊`
        }
      ]);
    }
  }, [isInitializing, userName]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  // Comando de voz instantâneo: grava um trecho curto e envia automaticamente.
  useEffect(() => {
    return () => {
      if (stopTimeoutRef.current) {
        window.clearTimeout(stopTimeoutRef.current);
        stopTimeoutRef.current = null;
      }
    };
  }, []);

  const streamChat = async (userMessage: string) => {
    abortControllerRef.current = new AbortController();

    try {
      if (!session) {
        console.error("❌ Sessão não encontrada no contexto");
        toast.error("Você precisa estar autenticado", {
          description: "Por favor, faça login novamente"
        });
        return;
      }

      console.log("🚀 Chamando financial-assistant...");

      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/financial-assistant`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${session.access_token}`,
          },
          body: JSON.stringify({
            messages: [...messages, { role: "user", content: userMessage }],
            userName: userName || undefined,
          }),
          signal: abortControllerRef.current.signal,
        }
      );

      console.log("📡 Response status:", response.status);

      if (!response.ok) {
        let errorMessage = "Erro ao processar mensagem";
        
        if (response.status === 403) {
          errorMessage = "Sessão expirada. Faça login novamente.";
          toast.error(errorMessage);
          return;
        }
        
        try {
          const errorData = await response.json();
          errorMessage = errorData.error || errorMessage;
          console.error("❌ Erro do servidor:", errorData);
        } catch (e) {
          const errorText = await response.text();
          console.error("❌ Erro (texto):", errorText);
          errorMessage = errorText || errorMessage;
        }
        throw new Error(errorMessage);
      }

      if (!response.body) {
        throw new Error("No response body");
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let textBuffer = "";
      let assistantContent = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        
        textBuffer += decoder.decode(value, { stream: true });

        let newlineIndex: number;
        while ((newlineIndex = textBuffer.indexOf("\n")) !== -1) {
          let line = textBuffer.slice(0, newlineIndex);
          textBuffer = textBuffer.slice(newlineIndex + 1);

          if (line.endsWith("\r")) line = line.slice(0, -1);
          if (line.startsWith(":") || line.trim() === "") continue;
          if (!line.startsWith("data: ")) continue;

          const jsonStr = line.slice(6).trim();
          if (jsonStr === "[DONE]") break;

          try {
            const parsed = JSON.parse(jsonStr);
            const content = parsed.choices?.[0]?.delta?.content;
            if (content) {
              assistantContent += content;
              setMessages(prev => {
                const newMessages = [...prev];
                const lastMsg = newMessages[newMessages.length - 1];
                if (lastMsg?.role === "assistant") {
                  newMessages[newMessages.length - 1] = {
                    role: "assistant",
                    content: assistantContent,
                  };
                } else {
                  newMessages.push({ role: "assistant", content: assistantContent });
                }
                return newMessages;
              });
            }
          } catch (e) {
            console.error("Parse error:", e);
          }
        }
      }
    } catch (error: any) {
      if (error.name === 'AbortError') {
        console.log("⏹️ Request aborted");
        return;
      }
      console.error("❌ Stream error:", error);
      toast.error(error.message || "Erro ao processar mensagem", {
        description: "Verifique sua conexão e tente novamente"
      });
      setMessages(prev => {
        const lastMsg = prev[prev.length - 1];
        if (lastMsg?.role === "assistant" && !lastMsg.content) {
          return prev.slice(0, -1);
        }
        return prev;
      });
    }
  };

  const handleSendWithText = async (text: string) => {
    if (!text.trim() || isLoading) return;

    const userMessage = text.trim();
    setInput("");
    setMessages(prev => [...prev, { role: "user", content: userMessage }]);
    setIsLoading(true);

    try {
      await streamChat(userMessage);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSend = async () => {
    await handleSendWithText(input);
  };

  const clearStopTimer = () => {
    if (stopTimeoutRef.current) {
      window.clearTimeout(stopTimeoutRef.current);
      stopTimeoutRef.current = null;
    }
  };

  const stopAndSendRecording = useCallback(async () => {
    if (!audioRecorderRef.current) return;

    clearStopTimer();
    setIsRecording(false);
    setIsTranscribing(true);

    try {
      if (!session?.access_token) {
        toast.error("Você precisa estar autenticado", { description: "Faça login novamente" });
        return;
      }

      const result = await audioRecorderRef.current.stopRecording();

      if (!result.valid) {
        toast.info("Não detectei sua fala", { description: result.error || "Tente novamente" });
        return;
      }

      const { data, error } = await supabase.functions.invoke("voice-to-text", {
        body: { audio: result.audio, mimeType: result.mimeType },
      });

      if (error) {
        throw error;
      }

      const text = (data as any)?.text as string | undefined;
      if (!text?.trim()) {
        toast.info("Não consegui reconhecer", { description: "Tente falar novamente" });
        return;
      }

      await handleSendWithText(text);
    } catch (error: any) {
      console.error("Erro no comando de voz:", error);
      toast.error("Erro no comando de voz", {
        description: error?.message || "Tente novamente",
      });
    } finally {
      setIsTranscribing(false);
      audioRecorderRef.current = null;
    }
  }, [session?.access_token, handleSendWithText]);

  const handleVoiceInput = useCallback(async () => {
    if (isRecording) {
      await stopAndSendRecording();
      return;
    }

    if (isLoading || isTranscribing) return;

    try {
      audioRecorderRef.current = new AudioRecorder();
      await audioRecorderRef.current.startRecording();
      setIsRecording(true);
      toast.info("Fale agora", { description: "Vou enviar automaticamente" });

      // Auto-stop para ficar "instantâneo" no celular (não precisa tocar de novo)
      stopTimeoutRef.current = window.setTimeout(() => {
        stopAndSendRecording();
      }, 5500);
    } catch (error: any) {
      console.error("Erro ao iniciar gravação:", error);
      toast.error("Erro ao acessar microfone", {
        description: error?.message || "Verifique as permissões do navegador",
      });
      setIsRecording(false);
      audioRecorderRef.current = null;
    }
  }, [isLoading, isRecording, isTranscribing, stopAndSendRecording]);

  if (isInitializing) {
    return (
      <Card className="fixed bottom-4 left-1/2 w-[92vw] max-w-[28rem] -translate-x-1/2 h-[70vh] max-h-[600px] sm:left-auto sm:right-4 sm:translate-x-0 sm:w-96 sm:h-[600px] flex flex-col items-center justify-center shadow-2xl z-50 border-2">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
        <p className="mt-2 text-sm text-muted-foreground">Carregando...</p>
      </Card>
    );
  }

  return (
    <Card className="fixed bottom-4 left-1/2 w-[92vw] max-w-[28rem] -translate-x-1/2 h-[70vh] max-h-[600px] sm:left-auto sm:right-4 sm:translate-x-0 sm:w-96 sm:h-[600px] flex flex-col shadow-2xl z-50 border-2">
      <div className="flex items-center justify-between p-4 border-b bg-primary text-primary-foreground rounded-t-lg">
        <div className="flex items-center gap-2">
          <Sparkles className="h-5 w-5" />
          <span className="font-semibold">Assistente Flex</span>
        </div>
        <Button variant="ghost" size="sm" onClick={onClose} className="h-8 w-8 p-0 hover:bg-primary-foreground/20">
          <X className="h-4 w-4" />
        </Button>
      </div>

      <ScrollArea className="flex-1 p-4" ref={scrollRef}>
        <div className="space-y-4">
          {messages.map((msg, idx) => (
            <div
              key={idx}
              className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
            >
              <div
                className={`max-w-[80%] rounded-lg p-3 ${
                  msg.role === "user"
                    ? "bg-primary text-primary-foreground"
                    : "bg-muted"
                }`}
              >
                <p className="text-sm whitespace-pre-wrap">{msg.content}</p>
              </div>
            </div>
          ))}
          {isLoading && (
            <div className="flex justify-start">
              <div className="bg-muted rounded-lg p-3">
                <Loader2 className="h-4 w-4 animate-spin" />
              </div>
            </div>
          )}
        </div>
      </ScrollArea>

      <div className="p-4 border-t">
        <div className="flex gap-2">
          <Input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyPress={(e) => e.key === "Enter" && handleSend()}
            placeholder={isRecording ? "Ouvindo..." : "Digite ou fale sua pergunta..."}
            disabled={isLoading || isRecording || isTranscribing}
            className="flex-1"
          />
          
          {/* Botão de Microfone */}
          <Button
            onClick={handleVoiceInput}
            disabled={isLoading || isTranscribing}
            size="icon"
            variant={isRecording ? "destructive" : "outline"}
            className={isRecording ? "animate-pulse" : ""}
          >
            {isTranscribing ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : isRecording ? (
              <MicOff className="h-4 w-4" />
            ) : (
              <Mic className="h-4 w-4" />
            )}
          </Button>

          {/* Botão de Enviar */}
          <Button 
            onClick={handleSend} 
            disabled={isLoading || !input.trim() || isRecording || isTranscribing} 
            size="icon"
          >
            {isLoading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
          </Button>
        </div>
      </div>
    </Card>
  );
};
