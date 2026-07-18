import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { Footer } from "@/components/Footer";
import { useAuth } from "@/contexts/AuthContext";
import { ArrowLeft, User, Calendar, CreditCard, Clock, CheckCircle, AlertCircle, Send, Timer, Star, Sparkles, Upload, Paperclip, FileImage, X, Building2, Save, Trash2, Loader2 } from "lucide-react";
import pixQrCode from "@/assets/pix-qrcode.jpg";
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
import { EmailNotificationsCard } from "@/components/EmailNotificationsCard";

interface ProfileData {
  full_name: string | null;
  email: string;
  created_at: string;
  trial_ends_at: string | null;
  authorized: boolean;
  custom_logo_url: string | null;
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
    price: "R$ 11,90",
    priceValue: 11.90,
    period: "/mês",
    duration: "30 dias",
  },
  annual: {
    name: "Anual",
    price: "R$ 119,00",
    priceValue: 119.00,
    period: "/ano",
    duration: "365 dias",
    originalPrice: "R$ 142,80",
    savings: "Economize R$ 23,80",
    monthlyEquivalent: "R$ 9,92/mês",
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
  const logoInputRef = useRef<HTMLInputElement>(null);
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const [isUploadingLogo, setIsUploadingLogo] = useState(false);
  const chavePix = "48991090922";

  const copyPixKey = () => {
    navigator.clipboard.writeText(chavePix);
    toast.success("Chave Pix copiada!");
  };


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
        .select("full_name, email, created_at, trial_ends_at, authorized, custom_logo_url")
        .eq("user_id", user?.id)
        .single();

      if (profileError) throw profileError;
      setProfile(profileData);
      if (profileData.custom_logo_url) {
        setLogoPreview(profileData.custom_logo_url);
      }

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

  const handleLogoSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
        toast.error("Formato inválido. Use JPG, PNG ou WebP.");
        return;
      }
      if (file.size > 2 * 1024 * 1024) {
        toast.error("Arquivo muito grande. Máximo 2MB.");
        return;
      }
      setLogoFile(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setLogoPreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSaveLogo = async () => {
    if (!user || !logoFile) return;

    try {
      setIsUploadingLogo(true);
      const fileExt = logoFile.name.split('.').pop();
      const fileName = `${user.id}/logo-${Date.now()}.${fileExt}`;
      
      const { error: uploadError } = await supabase.storage
        .from("business-logos")
        .upload(fileName, logoFile, { upsert: true });

      if (uploadError) throw uploadError;

      const { data: { publicUrl } } = supabase.storage
        .from("business-logos")
        .getPublicUrl(fileName);

      const { error: updateError } = await supabase
        .from("profiles")
        .update({ custom_logo_url: publicUrl })
        .eq("user_id", user.id);

      if (updateError) throw updateError;

      toast.success("Logo do negócio atualizada com sucesso!");
      setLogoFile(null);
      await loadProfileData();
    } catch (error: any) {
      console.error("Error uploading logo:", error);
      toast.error("Erro ao salvar logo");
    } finally {
      setIsUploadingLogo(false);
    }
  };

  const handleRemoveLogo = async () => {
    if (!user || !profile?.custom_logo_url) return;

    try {
      setIsUploadingLogo(true);
      
      const { error: updateError } = await supabase
        .from("profiles")
        .update({ custom_logo_url: null })
        .eq("user_id", user.id);

      if (updateError) throw updateError;

      toast.success("Logo removida!");
      setLogoPreview(null);
      setLogoFile(null);
      await loadProfileData();
    } catch (error: any) {
      console.error("Error removing logo:", error);
      toast.error("Erro ao remover logo");
    } finally {
      setIsUploadingLogo(false);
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
          {profile?.custom_logo_url && (
            <img src={profile.custom_logo_url} alt="Logo" className="h-10 w-10 object-contain flex-shrink-0" />
          )}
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

          <EmailNotificationsCard />

          {/* Business Logo Card */}
          <Card className="bg-card/50 backdrop-blur-sm border-border shadow-sm">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Building2 className="h-5 w-5 text-primary" />
                Logo do seu Negócio
              </CardTitle>
              <CardDescription>
                Personalize a plataforma com a logo da sua empresa
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="flex flex-col items-center justify-center gap-4">
                <div className="relative group">
                  <div className="w-32 h-32 rounded-2xl border-2 border-dashed border-border flex items-center justify-center overflow-hidden bg-muted/30">
                    {logoPreview ? (
                      <img src={logoPreview} alt="Logo Preview" className="w-full h-full object-contain p-2" />
                    ) : (
                      <div className="flex flex-col items-center gap-2 text-muted-foreground">
                        <Upload className="h-8 w-8" />
                        <span className="text-[10px] font-medium uppercase">Carregar Logo</span>
                      </div>
                    )}
                  </div>
                  {logoPreview && (
                    <button
                      onClick={handleRemoveLogo}
                      className="absolute -top-2 -right-2 bg-destructive text-white rounded-full p-1 shadow-lg hover:scale-110 transition-transform"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  )}
                </div>

                <div className="w-full flex gap-2">
                  <input
                    type="file"
                    ref={logoInputRef}
                    onChange={handleLogoSelect}
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                  />
                  <Button 
                    variant="outline" 
                    className="flex-1 h-10 text-xs uppercase font-bold tracking-wider" 
                    onClick={() => logoInputRef.current?.click()}
                    disabled={isUploadingLogo}
                  >
                    {logoFile ? "Trocar Seleção" : "Selecionar Logo"}
                  </Button>
                  {logoFile && (
                    <Button 
                      className="flex-1 h-10 text-xs uppercase font-bold tracking-wider" 
                      onClick={handleSaveLogo}
                      disabled={isUploadingLogo}
                    >
                      {isUploadingLogo ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <>
                          <Save className="h-4 w-4 mr-2" />
                          Salvar Logo
                        </>
                      )}
                    </Button>
                  )}
                </div>
                <p className="text-[10px] text-muted-foreground text-center italic">
                  Recomendado: 512x512px (PNG, JPG ou WebP). Máximo 2MB.
                </p>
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
                    <p className="text-lg font-bold text-primary">R$ 11,90</p>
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
                      <Badge className="bg-secondary text-secondary-foreground border-0 text-[10px] px-1.5">
                        Popular
                      </Badge>
                    </div>
                    <p className="font-semibold text-sm flex items-center gap-1">
                      <Sparkles className="h-3 w-3 text-primary" />
                      Anual
                    </p>
                    <p className="text-lg font-bold text-primary">R$ 119,00</p>
                    <p className="text-xs text-muted-foreground">365 dias</p>
                    <Badge className="mt-1 bg-primary/10 text-primary border-primary/20 text-[10px]">
                      2 meses grátis
                    </Badge>
                  </div>
                </div>
              </div>

              {/* Renewal Request Status */}
              {pendingRequest && (
                <div className="bg-primary/5 border border-primary/20 rounded-lg p-4 mt-4 space-y-2">
                  <div className="flex items-center gap-2 text-primary">
                    <Clock className="h-4 w-4 shrink-0" />
                    <span className="font-medium">Comprovante enviado — Aguardando Admin</span>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Enviado em {format(new Date(pendingRequest.requested_at), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR })}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    🔒 Seu acesso será liberado <strong>somente após o administrador confirmar</strong> o recebimento do pagamento Pix.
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
                          <p className="text-sm font-medium text-foreground">Escaneie o QR Code para pagar:</p>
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
                          <div className="space-y-0.5">
                            <p className="text-[11px] text-muted-foreground font-semibold text-center">
                              Chave Pix: telefone
                            </p>
                            <p className="text-[10px] text-muted-foreground text-center">
                              📷 Aponte sua câmera ou clique para copiar
                            </p>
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
            <CardContent className="pt-6 text-center">
              <p className="text-sm text-muted-foreground">
                <strong>OSMARJR Sistemas®</strong> - Gestão Financeira Inteligente
              </p>
              <a
                href="https://osmarjrsistemas.com"
                target="_blank"
                rel="noopener noreferrer"
                className="text-[10px] text-primary underline underline-offset-2 hover:opacity-80 transition-opacity"
              >
                suporte clica aqui
              </a>
            </CardContent>
          </Card>
        </div>
      </div>
      <Footer />
    </div>
  );
};


export default UserProfile;
