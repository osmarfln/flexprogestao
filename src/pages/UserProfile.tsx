import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { Footer } from "@/components/Footer";
import { useAuth } from "@/contexts/AuthContext";
import { ArrowLeft, User, Calendar, CreditCard, Clock, CheckCircle, AlertCircle, Send, Timer } from "lucide-react";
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

const UserProfile = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [subscription, setSubscription] = useState<SubscriptionData | null>(null);
  const [pendingRequest, setPendingRequest] = useState<RenewalRequest | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRequesting, setIsRequesting] = useState(false);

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

  const handleRenewalRequest = async () => {
    if (!user) return;
    setIsRequesting(true);

    try {
      const { error } = await supabase
        .from("subscription_renewal_requests")
        .insert({
          user_id: user.id,
          status: "pending",
          notes: `Solicitação de renovação de assinatura via Pix - ${profile?.full_name || profile?.email}`
        });

      if (error) throw error;

      toast.success("Solicitação de renovação enviada! O administrador será notificado.");
      await loadProfileData();
    } catch (error: any) {
      console.error("Error requesting renewal:", error);
      toast.error("Erro ao enviar solicitação");
    } finally {
      setIsRequesting(false);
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

              <div className="flex items-center justify-between py-2">
                <span className="text-muted-foreground">Valor Mensal</span>
                <span className="font-bold text-primary">R$ 14,90</span>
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
                      <AlertDialogTitle>Renovar Assinatura</AlertDialogTitle>
                      <AlertDialogDescription className="space-y-4">
                        <p>Para renovar sua assinatura, realize o pagamento via Pix:</p>
                        <div className="bg-muted p-4 rounded-lg text-center">
                          <p className="text-sm text-muted-foreground mb-1">Chave Pix</p>
                          <p className="font-mono font-bold text-lg">48991090922</p>
                          <p className="text-sm text-muted-foreground mt-2">Valor: <span className="font-bold">R$ 14,90</span></p>
                        </div>
                        <p className="text-sm">
                          Após o pagamento, clique em "Confirmar" para enviar a solicitação ao administrador. 
                          Sua assinatura será ativada após confirmação.
                        </p>
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Cancelar</AlertDialogCancel>
                      <AlertDialogAction onClick={handleRenewalRequest} disabled={isRequesting}>
                        {isRequesting ? "Enviando..." : "Confirmar Pagamento"}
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

export default UserProfile;
