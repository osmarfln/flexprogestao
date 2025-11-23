import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { X, Download, Smartphone } from "lucide-react";
import { Card } from "@/components/ui/card";

export const InstallPrompt = () => {
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [showPrompt, setShowPrompt] = useState(false);
  const [isIOS, setIsIOS] = useState(false);

  useEffect(() => {
    // 1. Verificar se já está instalado
    const isInstalled = window.matchMedia('(display-mode: standalone)').matches;
    if (isInstalled) {
      // Limpar contador se instalou
      localStorage.removeItem('pwa-visit-count');
      return;
    }

    // 2. Detectar iOS/Safari
    const isIOSDevice = /iPad|iPhone|iPod/.test(navigator.userAgent) && !(window as any).MSStream;
    setIsIOS(isIOSDevice);

    // 3. Contar visitas
    const visitCount = parseInt(localStorage.getItem('pwa-visit-count') || '0');
    const newVisitCount = visitCount + 1;
    localStorage.setItem('pwa-visit-count', newVisitCount.toString());

    // 4. Verificar se deve mostrar o prompt (mostrar sempre nas primeiras 2 visitas, depois a cada 3 visitas)
    const shouldShow = newVisitCount <= 2 || newVisitCount % 3 === 0;

    if (!shouldShow) return;

    // 5. Delay de 3 segundos antes de mostrar
    const timer = setTimeout(() => {
      if (isIOSDevice) {
        // Para iOS, mostrar imediatamente pois não há evento beforeinstallprompt
        setShowPrompt(true);
      }
    }, 3000);

    // 6. Escutar evento de instalação do PWA (Chrome/Edge/Android)
    const handler = (e: any) => {
      e.preventDefault();
      setDeferredPrompt(e);
      setShowPrompt(true);
    };

    window.addEventListener('beforeinstallprompt', handler);

    return () => {
      clearTimeout(timer);
      window.removeEventListener('beforeinstallprompt', handler);
    };
  }, []);

  const handleInstall = async () => {
    if (!deferredPrompt) return;

    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    
    if (outcome === 'accepted') {
      setShowPrompt(false);
      localStorage.setItem('pwa-installed', 'true');
      localStorage.removeItem('pwa-visit-count'); // Limpar contador após instalação
    }
    
    setDeferredPrompt(null);
  };

  const handleDismiss = () => {
    setShowPrompt(false);
  };

  if (!showPrompt) return null;

  // Prompt específico para iOS
  if (isIOS) {
    return (
      <div className="fixed bottom-4 left-4 right-4 z-50 md:left-auto md:right-4 md:max-w-sm animate-in slide-in-from-bottom duration-500">
        <Card className="p-4 shadow-lg border-2 border-primary">
          <div className="flex items-start gap-3">
            <div className="flex-shrink-0 w-10 h-10 bg-primary rounded-lg flex items-center justify-center">
              <Smartphone className="w-5 h-5 text-primary-foreground" />
            </div>
            
            <div className="flex-1">
              <h3 className="font-semibold text-sm mb-1">
                Instalar FlexPro Gestão
              </h3>
              <p className="text-xs text-muted-foreground mb-2">
                {parseInt(localStorage.getItem('pwa-visit-count') || '0') > 2 
                  ? 'Notamos que você usa o app com frequência! 🎉' 
                  : 'Acesse mais rápido e offline!'}
              </p>
              <p className="text-xs text-muted-foreground mb-3">
                Para instalar no iOS:
              </p>
              <ol className="text-xs text-muted-foreground mb-3 space-y-1 list-decimal list-inside">
                <li>Toque no ícone de compartilhar <span className="inline-block">⬆️</span></li>
                <li>Role e selecione "Adicionar à Tela de Início"</li>
                <li>Toque em "Adicionar"</li>
              </ol>
              
              <Button 
                size="sm" 
                variant="outline" 
                onClick={handleDismiss}
                className="w-full"
              >
                Agora não
              </Button>
            </div>
            
            <Button
              size="icon"
              variant="ghost"
              className="flex-shrink-0 h-6 w-6"
              onClick={handleDismiss}
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  // Prompt padrão para Chrome/Edge/Android
  return (
    <div className="fixed bottom-4 left-4 right-4 z-50 md:left-auto md:right-4 md:max-w-sm animate-in slide-in-from-bottom duration-500">
      <Card className="p-4 shadow-lg border-2 border-primary">
        <div className="flex items-start gap-3">
          <div className="flex-shrink-0 w-10 h-10 bg-primary rounded-lg flex items-center justify-center">
            <Download className="w-5 h-5 text-primary-foreground" />
          </div>
          
          <div className="flex-1">
            <h3 className="font-semibold text-sm mb-1">
              Instalar FlexPro Gestão
            </h3>
            <p className="text-xs text-muted-foreground mb-3">
              {parseInt(localStorage.getItem('pwa-visit-count') || '0') > 2 
                ? 'Você já visitou ' + localStorage.getItem('pwa-visit-count') + ' vezes! Instale para acesso ainda mais rápido 🚀' 
                : 'Instale o app para acesso rápido e offline'}
            </p>
            
            <div className="flex flex-col gap-2">
              <Button 
                size="sm" 
                onClick={handleInstall}
                className="w-full"
              >
                Instalar
              </Button>
              <Button 
                size="sm" 
                variant="outline" 
                onClick={handleDismiss}
                className="w-full"
              >
                Agora não
              </Button>
            </div>
          </div>
          
          <Button
            size="icon"
            variant="ghost"
            className="flex-shrink-0 h-6 w-6"
            onClick={handleDismiss}
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
      </Card>
    </div>
  );
};
