import { useState, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, CheckCircle2, Star, Sparkles, Upload, FileImage, X, Paperclip, Send } from "lucide-react";
import pixQrCode from "@/assets/pix-qrcode.jpg";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

type PlanType = "monthly" | "annual";

export default function PagarMensalidade() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [selectedPlan, setSelectedPlan] = useState<PlanType>("monthly");
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const chavePix = "48991090922";

  const plans = {
    monthly: {
      name: "Plano Mensal",
      price: "R$ 11,90",
      priceValue: 11.90,
      period: "/mês",
      description: "Ideal para quem quer testar",
      duration: "30 dias de acesso",
    },
    annual: {
      name: "Plano Anual",
      price: "R$ 119,00",
      priceValue: 119.00,
      period: "/ano",
      description: "Melhor custo-benefício",
      duration: "365 dias de acesso",
      originalPrice: "R$ 142,80",
      savings: "Economize R$ 23,80",
      monthlyEquivalent: "R$ 9,92/mês",
    },
  };

  const beneficios = [
    "Controle completo de receitas e despesas",
    "Gestão de transações com categorias personalizadas",
    "Relatórios financeiros detalhados e gráficos",
    "Sistema de pagamento de contas organizadas",
    "Controle de vencimentos e lembretes",
    "Dashboard com visão geral das finanças",
    "Acesso multiplataforma (Web e Mobile)",
    "Armazenamento seguro na nuvem",
    "Backup automático dos dados",
    "Suporte técnico especializado",
    "Atualizações constantes e novas funcionalidades",
    "Interface moderna e intuitiva"
  ];

  const copyPixKey = () => {
    navigator.clipboard.writeText(chavePix);
    toast.success("Chave Pix copiada!");
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const allowedTypes = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
      if (!allowedTypes.includes(file.type)) {
        toast.error("Formato inválido. Use JPG, PNG, WebP ou PDF.");
        return;
      }
      if (file.size > 5 * 1024 * 1024) {
        toast.error("Arquivo muito grande. Máximo 5MB.");
        return;
      }
      setReceiptFile(file);
    }
  };

  const removeFile = () => {
    setReceiptFile(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleSubmitReceipt = async () => {
    if (!user) {
      toast.error("Você precisa estar logado para enviar o comprovante.");
      navigate("/auth");
      return;
    }

    if (!receiptFile) {
      toast.error("Por favor, anexe o comprovante de pagamento.");
      return;
    }

    setIsUploading(true);

    try {
      // Upload receipt file
      const fileExt = receiptFile.name.split('.').pop();
      const fileName = `${user.id}/${Date.now()}.${fileExt}`;
      
      const { error: uploadError } = await supabase.storage
        .from("subscription-receipts")
        .upload(fileName, receiptFile);

      if (uploadError) throw uploadError;

      // Get user profile
      const { data: profileData } = await supabase
        .from("profiles")
        .select("full_name, email")
        .eq("user_id", user.id)
        .single();

      // Create renewal request with attachment path
      const { error } = await supabase
        .from("subscription_renewal_requests")
        .insert({
          user_id: user.id,
          status: "pending",
          notes: `Solicitação de pagamento - Plano ${currentPlan.name} (${currentPlan.price}) - ${profileData?.full_name || profileData?.email}`,
          attachment_path: fileName
        });

      if (error) throw error;

      toast.success("Comprovante enviado! Aguardando aprovação do administrador.");
      setReceiptFile(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    } catch (error: any) {
      console.error("Error submitting receipt:", error);
      toast.error("Erro ao enviar comprovante");
    } finally {
      setIsUploading(false);
    }
  };

  const currentPlan = plans[selectedPlan];

  return (
    <div className="min-h-screen bg-background">
      <div className="container mx-auto px-4 py-8">
        <Button
          variant="ghost"
          onClick={() => navigate("/")}
          className="mb-6"
        >
          <ArrowLeft className="mr-2 h-4 w-4" />
          Voltar
        </Button>

        <div className="max-w-4xl mx-auto space-y-8">
          <div className="text-center space-y-4">
            <h1 className="text-4xl font-bold text-foreground">
              Escolha seu Plano
            </h1>
            <p className="text-muted-foreground text-lg">
              Continue aproveitando todos os recursos do Flex Pro Gestão
            </p>
          </div>

          {/* Plan Selection */}
          <div className="grid md:grid-cols-2 gap-4">
            {/* Monthly Plan */}
            <Card 
              className={cn(
                "cursor-pointer transition-all hover:shadow-lg border-2",
                selectedPlan === "monthly" ? "border-primary bg-primary/5" : "border-border"
              )}
              onClick={() => setSelectedPlan("monthly")}
            >
              <CardHeader className="text-center pb-2">
                <CardTitle className="text-xl">{plans.monthly.name}</CardTitle>
                <CardDescription>{plans.monthly.description}</CardDescription>
              </CardHeader>
              <CardContent className="text-center space-y-2">
                <div>
                  <span className="text-4xl font-bold text-foreground">{plans.monthly.price}</span>
                  <span className="text-muted-foreground">{plans.monthly.period}</span>
                </div>
                <p className="text-sm text-muted-foreground">{plans.monthly.duration}</p>
              </CardContent>
            </Card>

            {/* Annual Plan */}
            <Card 
              className={cn(
                "cursor-pointer transition-all hover:shadow-lg border-2 relative",
                selectedPlan === "annual" ? "border-primary bg-primary/5" : "border-border"
              )}
              onClick={() => setSelectedPlan("annual")}
            >
              <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                <Badge className="bg-gradient-to-r from-amber-500 to-orange-500 text-white border-0">
                  <Star className="h-3 w-3 mr-1" />
                  Mais Popular
                </Badge>
              </div>
              <CardHeader className="text-center pb-2 pt-6">
                <CardTitle className="text-xl flex items-center justify-center gap-2">
                  <Sparkles className="h-5 w-5 text-amber-500" />
                  {plans.annual.name}
                </CardTitle>
                <CardDescription>{plans.annual.description}</CardDescription>
              </CardHeader>
              <CardContent className="text-center space-y-2">
                <div>
                  <span className="text-sm text-muted-foreground line-through mr-2">
                    {plans.annual.originalPrice}
                  </span>
                </div>
                <div>
                  <span className="text-4xl font-bold text-primary">{plans.annual.price}</span>
                  <span className="text-muted-foreground">{plans.annual.period}</span>
                </div>
                <p className="text-sm text-muted-foreground">{plans.annual.duration}</p>
                <div className="flex flex-col gap-1">
                  <Badge variant="secondary" className="text-xs">
                    {plans.annual.monthlyEquivalent}
                  </Badge>
                  <Badge className="bg-green-500/10 text-green-600 border-green-500/20">
                    {plans.annual.savings}
                  </Badge>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Payment Card */}
          <Card className="border-2 border-primary">
            <CardHeader className="text-center">
              <CardTitle className="text-2xl">{currentPlan.name}</CardTitle>
              <CardDescription>
                Acesso completo a todas as funcionalidades
              </CardDescription>
              <div className="pt-4">
                <span className="text-5xl font-bold text-primary">
                  {currentPlan.price}
                </span>
                <span className="text-muted-foreground">{currentPlan.period}</span>
              </div>
              {selectedPlan === "annual" && (
                <Badge className="mt-2 bg-green-500/10 text-green-600 border-green-500/20">
                  2 meses grátis inclusos!
                </Badge>
              )}
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="bg-muted/50 p-6 rounded-lg space-y-4">
                <h3 className="font-semibold text-lg text-center">
                  Pagamento via Pix
                </h3>
                <div className="flex flex-col items-center gap-4">
                  <button
                    type="button"
                    onClick={copyPixKey}
                    className="relative group cursor-pointer focus:outline-none"
                    title="Clique para copiar a chave Pix"
                  >
                    <img
                      src={pixQrCode}
                      alt="QR Code Pix"
                      className="w-48 h-48 rounded-lg border-4 border-primary/20 shadow-md transition-opacity group-hover:opacity-80"
                    />
                    <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                      <span className="bg-background/90 text-foreground text-xs font-medium px-2 py-1 rounded-md shadow">
                        Copiar chave Pix
                      </span>
                    </div>
                  </button>
                  <div className="text-center space-y-1">
                    <p className="text-[11px] text-muted-foreground font-semibold">
                      Chave Pix: telefone · {chavePix}
                    </p>
                    <p className="text-[10px] text-muted-foreground">
                      📷 Aponte sua câmera ou clique para copiar
                    </p>
                  </div>
                </div>
                <div className="text-center pt-2 border-t border-border">
                  <p className="text-lg font-bold text-primary">
                    Valor a pagar: {currentPlan.price}
                  </p>
                </div>
              </div>

              <div className="space-y-3">
                <h3 className="font-semibold text-lg">Benefícios inclusos:</h3>
                <div className="grid gap-2">
                  {beneficios.map((beneficio, index) => (
                    <div key={index} className="flex items-start gap-3">
                      <CheckCircle2 className="h-5 w-5 text-primary flex-shrink-0 mt-0.5" />
                      <span className="text-sm text-foreground">{beneficio}</span>
                    </div>
                  ))}
                </div>
              </div>

              {selectedPlan === "annual" && (
                <div className="bg-gradient-to-r from-amber-500/10 to-orange-500/10 p-6 rounded-lg text-center space-y-3 border border-amber-500/20">
                  <Badge className="bg-gradient-to-r from-amber-500 to-orange-500 text-white border-0">
                    <Sparkles className="h-3 w-3 mr-1" />
                    Oferta Especial
                  </Badge>
                  <p className="text-sm text-foreground">
                    Com o plano anual você paga apenas <strong>R$ 12,42/mês</strong> e ainda ganha <strong>2 meses grátis</strong>!
                  </p>
                </div>
              )}

              <div className="bg-primary/10 p-6 rounded-lg text-center space-y-3">
                <Badge variant="secondary" className="text-sm">
                  Investimento Inteligente
                </Badge>
                <p className="text-sm text-muted-foreground">
                  {selectedPlan === "monthly" 
                    ? "Menos de 50 centavos por dia para ter o controle total das suas finanças"
                    : "Menos de 41 centavos por dia para ter o controle total das suas finanças"
                  }
                </p>
              </div>

              {/* Upload Receipt Section */}
              <div className="bg-muted/50 p-6 rounded-lg space-y-4 border-2 border-dashed border-primary/30">
                <h3 className="font-semibold text-lg text-center flex items-center justify-center gap-2">
                  <Paperclip className="h-5 w-5 text-primary" />
                  Anexar Comprovante de Pagamento
                </h3>
                <p className="text-sm text-muted-foreground text-center">
                  Após realizar o pagamento via Pix, anexe o comprovante abaixo para liberar seu acesso.
                </p>
                
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,application/pdf"
                  onChange={handleFileSelect}
                  className="hidden"
                />
                
                {!receiptFile ? (
                  <Button
                    type="button"
                    variant="outline"
                    className="w-full h-24 border-dashed border-2"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <div className="flex flex-col items-center gap-2">
                      <Upload className="h-8 w-8 text-muted-foreground" />
                      <span className="text-muted-foreground">
                        Clique para anexar o comprovante
                      </span>
                      <span className="text-xs text-muted-foreground">
                        JPG, PNG, WebP ou PDF (máx. 5MB)
                      </span>
                    </div>
                  </Button>
                ) : (
                  <div className="flex items-center justify-between p-4 bg-background rounded-lg border">
                    <div className="flex items-center gap-3">
                      <FileImage className="h-8 w-8 text-primary" />
                      <div>
                        <p className="font-medium truncate max-w-[200px]">
                          {receiptFile.name}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {(receiptFile.size / 1024).toFixed(1)} KB
                        </p>
                      </div>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={removeFile}
                    >
                      <X className="h-5 w-5" />
                    </Button>
                  </div>
                )}

                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button 
                      className="w-full" 
                      size="lg"
                      disabled={!receiptFile || isUploading}
                    >
                      <Send className="h-4 w-4 mr-2" />
                      {isUploading ? "Enviando..." : "Enviar Comprovante para Aprovação"}
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Confirmar Envio</AlertDialogTitle>
                      <AlertDialogDescription>
                        Você está enviando o comprovante de pagamento do <strong>Plano {currentPlan.name}</strong> ({currentPlan.price}).
                        <br /><br />
                        Após o envio, o administrador irá analisar e aprovar seu acesso.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Cancelar</AlertDialogCancel>
                      <AlertDialogAction onClick={handleSubmitReceipt} disabled={isUploading}>
                        {isUploading ? "Enviando..." : "Confirmar Envio"}
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </div>

              <div className="text-center pt-4 space-y-1">
                <p className="text-sm font-semibold text-foreground">
                  Sistema desenvolvido por
                </p>
                <p className="text-lg font-bold text-primary">
                  OSMARJR Sistemas®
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

          <Card className="bg-muted/50">
            <CardContent className="pt-6">
              <div className="text-center space-y-2">
                <p className="text-sm text-muted-foreground">
                  Após enviar o comprovante, seu acesso será liberado em até 24 horas.
                </p>
                <p className="text-xs text-muted-foreground">
                  Em caso de dúvidas, entre em contato com o suporte.
                </p>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
