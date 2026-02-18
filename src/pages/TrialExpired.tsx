import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ShieldX, CreditCard, Sparkles, LogOut } from "lucide-react";
import { Footer } from "@/components/Footer";
import { supabase } from "@/integrations/supabase/client";
import flexproLogo from "@/assets/flexpro-logo.png";
import pixQrCode from "@/assets/pix-qrcode.jpg";
import { toast } from "sonner";

const chavePix = "48991090922";

const TrialExpired = () => {
  const navigate = useNavigate();

  const copyPixKey = () => {
    navigator.clipboard.writeText(chavePix);
    toast.success("Chave Pix copiada!");
  };

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    navigate("/auth");
  };

  return (
    <div className="min-h-screen flex flex-col bg-gradient-to-br from-background to-muted">
      <div className="flex-1 flex items-center justify-center p-4">
        <Card className="w-full max-w-lg">
          <CardHeader className="text-center space-y-4">
            <div className="flex justify-center">
              <img 
                src={flexproLogo} 
                alt="FlexPro Logo" 
                className="h-20 w-20 object-contain"
              />
            </div>
            <div className="mx-auto bg-destructive/10 p-4 rounded-full">
              <ShieldX className="h-12 w-12 text-destructive" />
            </div>
            <CardTitle className="text-2xl font-bold text-destructive">
              Acesso Bloqueado
            </CardTitle>
            <CardDescription className="text-base">
              Seu período de teste gratuito de 3 dias expirou. 
              Seu acesso está <strong>bloqueado</strong> até a confirmação do pagamento pelo administrador.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Blocked message */}
            <div className="p-4 bg-destructive/10 border border-destructive/20 rounded-lg text-center">
              <p className="text-sm text-destructive font-medium">
                🔒 Todas as funções do sistema estão bloqueadas até que você assine nosso aplicativo.
              </p>
            </div>

            {/* Benefits */}
            <div className="space-y-3">
              <h3 className="font-semibold text-center">O que você terá com a assinatura:</h3>
              <div className="grid grid-cols-1 gap-3">
                <div className="flex items-center gap-3 p-3 bg-primary/5 rounded-lg">
                  <Sparkles className="h-5 w-5 text-primary" />
                  <span className="text-sm">Gestão financeira completa</span>
                </div>
                <div className="flex items-center gap-3 p-3 bg-primary/5 rounded-lg">
                  <Sparkles className="h-5 w-5 text-primary" />
                  <span className="text-sm">Relatórios e gráficos detalhados</span>
                </div>
                <div className="flex items-center gap-3 p-3 bg-primary/5 rounded-lg">
                  <Sparkles className="h-5 w-5 text-primary" />
                  <span className="text-sm">Assistente financeiro com IA</span>
                </div>
                <div className="flex items-center gap-3 p-3 bg-primary/5 rounded-lg">
                  <Sparkles className="h-5 w-5 text-primary" />
                  <span className="text-sm">Comando por voz para transações</span>
                </div>
              </div>
            </div>

            {/* Pricing */}
            <div className="grid grid-cols-2 gap-3">
              <div className="text-center p-3 bg-primary/10 rounded-lg">
                <p className="text-xs text-muted-foreground mb-1">Plano Mensal</p>
                <p className="text-2xl font-bold text-primary">R$ 11,90</p>
...
                <p className="text-2xl font-bold text-primary">R$ 119,00</p>
                <p className="text-xs text-muted-foreground mt-1">365 dias</p>
              </div>
            </div>

            {/* QR Code Pix */}
            <div className="text-center p-4 bg-muted rounded-lg space-y-3">
              <p className="text-sm font-medium">📱 Passo 1: Escaneie o QR Code para pagar via Pix</p>
              <div className="flex justify-center">
                <button
                  type="button"
                  onClick={copyPixKey}
                  className="relative group cursor-pointer focus:outline-none"
                  title="Clique para copiar a chave Pix"
                >
                  <img
                    src={pixQrCode}
                    alt="QR Code Pix"
                    className="w-44 h-44 rounded-lg border-4 border-primary/20 shadow-md transition-opacity group-hover:opacity-80"
                  />
                  <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                    <span className="bg-background/90 text-foreground text-xs font-medium px-2 py-1 rounded-md shadow">
                      Copiar chave Pix
                    </span>
                  </div>
                </button>
              </div>
              <div className="space-y-1">
                <p className="text-[11px] text-muted-foreground font-semibold">
                  Chave Pix: telefone · {chavePix}
                </p>
                <p className="text-[10px] text-muted-foreground">
                  📷 Aponte sua câmera ou clique para copiar
                </p>
              </div>
            </div>

            {/* Step 2 */}
            <div className="p-3 bg-primary/5 border border-primary/20 rounded-lg">
              <p className="text-sm font-medium text-foreground">
                📎 Passo 2: Envie o comprovante
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                Após pagar, acesse seu perfil, selecione o plano desejado, anexe o comprovante e aguarde a confirmação do administrador.
              </p>
            </div>

            {/* Actions */}
            <div className="space-y-3">
              <Button 
                className="w-full gap-2" 
                size="lg"
                onClick={() => navigate("/perfil")}
              >
                <CreditCard className="h-4 w-4" />
                Ir para Meu Perfil → Enviar Comprovante
              </Button>
              <p className="text-xs text-center text-muted-foreground">
                🔒 Seu acesso será liberado <strong>somente após o administrador confirmar</strong> o recebimento do pagamento.
              </p>
              <Button 
                variant="outline"
                className="w-full gap-2"
                onClick={handleSignOut}
              >
                <LogOut className="h-4 w-4" />
                Fazer Logout
              </Button>
            </div>

            {/* Support */}
            <div className="text-center pt-4 border-t border-border">
              <p className="text-xs text-muted-foreground">
                <strong>OSMARJR Sistemas®</strong>
              </p>
              <a
                href="https://osmarjrsistemas.com"
                target="_blank"
                rel="noopener noreferrer"
                className="text-[10px] text-primary underline underline-offset-2 hover:opacity-80 transition-opacity"
              >
                suporte clica aqui
              </a>
            </div>
          </CardContent>
        </Card>
      </div>
      <Footer />
    </div>
  );
};

export default TrialExpired;
