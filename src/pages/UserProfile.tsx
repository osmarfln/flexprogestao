import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { Footer } from "@/components/Footer";
import { useAuth } from "@/contexts/AuthContext";
import { ArrowLeft, User, Calendar, CreditCard, Clock, CheckCircle, AlertCircle, Send, Timer, Star, Sparkles, Copy, Upload, Paperclip, FileImage, X } from "lucide-react";
import { format, differenceInDays, isPast, differenceInHours } from "date-fns";
import { ptBR } from "date-fns/locale";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

interface ProfileData {
  full_name: string | null;
  email: string;
  created_at: string;
  trial_ends_at: string | null;
  authorized: boolean;
}

interface SubscriptionData {
  expires_at: string;
  confirmed_at: string | null;
}

interface RenewalRequest {
  id: string;
  status: string;
  requested_at: string;
}

type PlanType = "monthly" | "annual";

const PLANS = {
  monthly: {
    name: "Mensal",
    price: "R$ 14,90",
    priceValue: 14.90,
    period: "/mês",
    duration: "30 dias",
  },
  annual: {
    name: "Anual",
    price: "R$ 149,00",
    priceValue: 149.00,
    period: "/ano",
    duration: "365 dias",
    originalPrice: "R$ 178,80",
    savings: "Economize R$ 29,80",
    monthlyEquivalent: "R$ 12,42/mês",
  },
};

const UserProfile = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [subscription, setSubscription] = useState<SubscriptionData | null>(null);
  const [pendingRequest, setPendingRequest] = useState<RenewalRequest | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRequesting, setIsRequesting] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState<PlanType>("monthly");
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const chavePix = "48991090922";

  useEffect(() => {
    if (user) {
      loadProfileData();
    }
  }, [user]);

  const loadProfileData = async () => {
    try {
      // Fetch profile
      const { data: profileData, error: profileError } = await supabase
        .from("profiles")
        .select("full_name, email, created_at, trial_ends_at, authorized")
        .eq("user_id", user?.id)
        .single();

      if (profileError) throw profileError;
      setProfile(profileData);

      // Fetch latest subscription
      const { data: subData } = await supabase
        .from("subscription_payments")
        .select("expires_at, confirmed_at")
        .eq("user_id", user?.id)
        .order("expires_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      setSubscription(subData);

      // Fetch pending renewal request
      const { data: requestData } = await supabase
        .from("subscription_renewal_requests")
        .select("id, status, requested_at")
        .eq("user_id", user?.id)
        .eq("status", "pending")
        .order("requested_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      setPendingRequest(requestData);
    } catch (error) {
      console.error("Error loading profile:", error);
      toast.error("Erro ao carregar perfil");
    } finally {
      setIsLoading(false);
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      // Validate file type
      const allowedTypes = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
      if (!allowedTypes.includes(file.type)) {
        toast.error("Formato inválido. Use JPG, PNG, WebP ou PDF.");
        return;
      }
      // Validate file size (max 5MB)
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

  const handleRenewalRequest = async () => {
    if (!user) return;
    
    if (!receiptFile) {
      toast.error("Por favor, anexe o comprovante de pagamento.");
      return;
    }

    setIsRequesting(true);
    setIsUploading(true);

    const currentPlan = PLANS[selectedPlan];

    try {
      // Upload receipt file
      const fileExt = receiptFile.name.split('.').pop();
      const fileName = `${user.id}/${Date.now()}.${fileExt}`;
      
      const { error: uploadError } = await supabase.storage
        .from("subscription-receipts")
        .upload(fileName, receiptFile);

      if (uploadError) throw uploadError;

      // Create renewal request with attachment path
      const { error } = await supabase
        .from("subscription_renewal_requests")
        .insert({
          user_id: user.id,
          status: "pending",
          notes: `Solicitação de renovação - Plano ${currentPlan.name} (${currentPlan.price}) - ${profile?.full_name || profile?.email}`,
          attachment_path: fileName
        });

      if (error) throw error;

      toast.success("Comprovante enviado! Aguardando aprovação do administrador.");
      setReceiptFile(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
      await loadProfileData();
    } catch (error: any) {
      console.error("Error requesting renewal:", error);
      toast.error("Erro ao enviar solicitação");
    } finally {
      setIsRequesting(false);
      setIsUploading(false);
    }
  };

  const copyPixKey = () => {
    navigator.clipboard.writeText(chavePix);
    toast.success("Chave Pix copiada!");
  };

  const getSubscriptionStatus = () => {
    // Check if user has an active subscription
    if (subscription && !isPast(new Date(subscription.expires_at))) {
      const expiresAt = new Date(subscription.expires_at);
      const daysUntilExpiry = differenceInDays(expiresAt, new Date());

      if (daysUntilExpiry <= 7) {
        return { label: `Expira em ${daysUntilExpiry} dias`, color: "secondary" as const, icon: Clock, type: "subscription" };
      } else {
        return { label: "Ativa", color: "default" as const, icon: CheckCircle, type: "subscription" };
      }
    }

    // Check if user is authorized (admin approved)
    if (profile?.authorized) {
      return { label: "Ativa (Assinante)", color: "default" as const, icon: CheckCircle, type: "subscription" };
    }

    // Check if user is in trial period
    if (profile?.trial_ends_at) {
      const trialEndsAt = new Date(profile.trial_ends_at);
      if (!isPast(trialEndsAt)) {
        const daysLeft = differenceInDays(trialEndsAt, new Date());
        const hoursLeft = differenceInHours(trialEndsAt, new Date()) % 24;
        if (daysLeft > 0) {
          return { label: `Teste grátis (${daysLeft} dias restantes)`, color: "secondary" as const, icon: Timer, type: "trial" };
        } else {
          return { label: `Teste grátis (${hoursLeft}h restantes)`, color: "secondary" as const, icon: Timer, type: "trial" };
        }
      }
    }

    // Trial expired and no subscription
    return { label: "Expirado", color: "destructive" as const, icon: AlertCircle, type: "expired" };
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  const subscriptionStatus = getSubscriptionStatus();
  const StatusIcon = subscriptionStatus.icon;
  const currentPlan = PLANS[selectedPlan];

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <div className="flex-1 container mx-auto px-4 py-6 max-w-2xl">
        {/* Header */}
        <div className="flex items-center gap-4 mb-6">
          <Button variant="ghost" size="icon" onClick={() => navigate("/")}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <h1 className="text-2xl font-bold">Meu Perfil</h1>
        </div>

        <div className="space-y-4">
          {/* User Info Card */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <User className="h-5 w-5 text-primary" />
                Informações do Usuário
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between py-2 border-b border-border">
                <span className="text-muted-foreground">Nome</span>
                <span className="font-medium">{profile?.full_name || "Não informado"}</span>
              </div>
              <div className="flex items-center justify-between py-2 border-b border-border">
                <span className="text-muted-foreground">Email</span>
                <span className="font-medium text-sm">{profile?.email}</span>
              </div>
              <div className="flex items-center justify-between py-2">
                <span className="text-muted-foreground flex items-center gap-2">
                  <Calendar className="h-4 w-4" />
                  Membro desde
                </span>
                <span className="font-medium">
                  {profile?.created_at 
                    ? format(new Date(profile.created_at), "dd 'de' MMMM 'de' yyyy", { locale: ptBR })
                    : "-"
                  }
                </span>
              </div>
            </CardContent>
          </Card>

          {/* Subscription Card */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <CreditCard className="h-5 w-5 text-primary" />
                Assinatura
              </CardTitle>
              <CardDescription>
                Gerencie sua assinatura do FlexPro
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between py-2 border-b border-border">
                <span className="text-muted-foreground">Status</span>
                <Badge variant={subscriptionStatus.color} className="flex items-center gap-1">
                  <StatusIcon className="h-3 w-3" />
                  {subscriptionStatus.label}
                </Badge>
              </div>
              
              {subscription && (
                <div className="flex items-center justify-between py-2 border-b border-border">
                  <span className="text-muted-foreground">Data de Vencimento</span>
                  <span className="font-medium">
                    {format(new Date(subscription.expires_at), "dd/MM/yyyy", { locale: ptBR })}
                  </span>
                </div>
              )}

              {/* Pricing Options */}
              <div className="space-y-3 pt-2">
                <Label className="text-sm font-medium">Planos Disponíveis:</Label>
                <div className="grid grid-cols-2 gap-3">
                  <div 
                    className={`p-3 rounded-lg border-2 cursor-pointer transition-all ${
                      selectedPlan === "monthly" 
                        ? "border-primary bg-primary/5" 
                        : "border-border hover:border-primary/50"
                    }`}
                    onClick={() => setSelectedPlan("monthly")}
                  >
                    <p className="font-semibold text-sm">Mensal</p>
                    <p className="text-lg font-bold text-primary">R$ 14,90</p>
                    <p className="text-xs text-muted-foreground">30 dias</p>
                  </div>
                  <div 
                    className={`p-3 rounded-lg border-2 cursor-pointer transition-all relative ${
                      selectedPlan === "annual" 
                        ? "border-primary bg-primary/5" 
                        : "border-border hover:border-primary/50"
                    }`}
                    onClick={() => setSelectedPlan("annual")}
                  >
                    <div className="absolute -top-2 right-2">
                      <Badge className="bg-gradient-to-r from-amber-500 to-orange-500 text-white border-0 text-[10px] px-1.5">
                        <Star className="h-2 w-2 mr-0.5" />
                        Popular
                      </Badge>
                    </div>
                    <p className="font-semibold text-sm flex items-center gap-1">
                      <Sparkles className="h-3 w-3 text-amber-500" />
                      Anual
                    </p>
                    <p className="text-lg font-bold text-primary">R$ 149,00</p>
                    <p className="text-xs text-muted-foreground">365 dias</p>
                    <Badge className="mt-1 bg-green-500/10 text-green-600 border-green-500/20 text-[10px]">
                      2 meses grátis
                    </Badge>
                  </div>
                </div>
              </div>

              {/* Renewal Request Status */}
              {pendingRequest && (
                <div className="bg-amber-500/10 border border-amber-500/20 rounded-lg p-4 mt-4">
                  <div className="flex items-center gap-2 text-amber-600 dark:text-amber-400">
                    <Clock className="h-4 w-4" />
                    <span className="font-medium">Solicitação de Renovação Pendente</span>
                  </div>
                  <p className="text-sm text-muted-foreground mt-1">
                    Enviada em {format(new Date(pendingRequest.requested_at), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR })}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    Aguardando confirmação do administrador.
                  </p>
                </div>
              )}

              {/* Renewal Button */}
              {!pendingRequest && (
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button className="w-full mt-4" size="lg">
                      <Send className="h-4 w-4 mr-2" />
                      Renovar Assinatura via Pix
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Renovar Assinatura - Plano {currentPlan.name}</AlertDialogTitle>
                      <AlertDialogDescription className="space-y-4">
                        <p>Para renovar sua assinatura, realize o pagamento via Pix:</p>
                        
                        <div className="bg-muted p-4 rounded-lg text-center space-y-3">
                          <p className="text-sm text-muted-foreground">Chave Pix</p>
                          <div className="flex items-center justify-center gap-2">
                            <p className="font-mono font-bold text-lg">{chavePix}</p>
                            <Button variant="ghost" size="icon" className="h-8 w-8" onClick={copyPixKey}>
                              <Copy className="h-4 w-4" />
                            </Button>
                          </div>
                          <div className="pt-2 border-t border-border">
                            <p className="text-sm text-muted-foreground">
                              Plano: <span className="font-semibold">{currentPlan.name}</span>
                            </p>
                            <p className="text-lg font-bold text-primary">{currentPlan.price}</p>
                            <p className="text-xs text-muted-foreground">
                              Válido por {currentPlan.duration}
                            </p>
                          </div>
                          {selectedPlan === "annual" && (
                            <Badge className="bg-green-500/10 text-green-600 border-green-500/20">
                              <Sparkles className="h-3 w-3 mr-1" />
                              2 meses grátis inclusos!
                            </Badge>
                          )}
                        </div>
                        
                        {/* File Upload Section */}
                        <div className="space-y-3 pt-2 border-t border-border">
                          <p className="text-sm font-medium text-foreground">
                            Anexar Comprovante de Pagamento:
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
                              className="w-full h-20 border-dashed"
                              onClick={() => fileInputRef.current?.click()}
                            >
                              <div className="flex flex-col items-center gap-2">
                                <Upload className="h-6 w-6 text-muted-foreground" />
                                <span className="text-sm text-muted-foreground">
                                  Clique para anexar o comprovante
                                </span>
                                <span className="text-xs text-muted-foreground">
                                  JPG, PNG, WebP ou PDF (máx. 5MB)
                                </span>
                              </div>
                            </Button>
                          ) : (
                            <div className="flex items-center justify-between p-3 bg-muted rounded-lg">
                              <div className="flex items-center gap-2">
                                <FileImage className="h-5 w-5 text-primary" />
                                <div>
                                  <p className="text-sm font-medium truncate max-w-[200px]">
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
                                className="h-8 w-8"
                                onClick={removeFile}
                              >
                                <X className="h-4 w-4" />
                              </Button>
                            </div>
                          )}
                        </div>
                        
                        <p className="text-sm text-muted-foreground">
                          Após anexar o comprovante, clique em "Enviar" para que o administrador aprove sua renovação.
                        </p>
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel onClick={removeFile}>Cancelar</AlertDialogCancel>
                      <AlertDialogAction 
                        onClick={handleRenewalRequest} 
                        disabled={isRequesting || !receiptFile}
                      >
                        {isUploading ? "Enviando..." : isRequesting ? "Processando..." : "Enviar Comprovante"}
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              )}
            </CardContent>
          </Card>

          {/* Info Card */}
          <Card className="bg-primary/5 border-primary/20">
            <CardContent className="pt-6">
              <p className="text-sm text-muted-foreground text-center">
                <strong>OSMARJR Sistemas®</strong> - Gestão Financeira Inteligente
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
      <Footer />
    </div>
  );
};

// Add missing Label import
const Label = ({ children, className }: { children: React.ReactNode; className?: string }) => (
  <label className={className}>{children}</label>
);

export default UserProfile;
