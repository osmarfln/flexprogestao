import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { AlertCircle, Clock, X, CreditCard } from "lucide-react";
import { differenceInDays, isPast } from "date-fns";

interface SubscriptionStatus {
  type: "trial" | "subscription" | "expired";
  expiresAt: Date | null;
  daysLeft: number;
}

export const SubscriptionExpiryNotification = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [status, setStatus] = useState<SubscriptionStatus | null>(null);
  const [dismissed, setDismissed] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (user) {
      checkSubscriptionStatus();
    }
  }, [user]);

  const checkSubscriptionStatus = async () => {
    try {
      // Check for active subscription
      const { data: subscription } = await supabase
        .from("subscription_payments")
        .select("expires_at")
        .eq("user_id", user?.id)
        .order("expires_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (subscription && !isPast(new Date(subscription.expires_at))) {
        const expiresAt = new Date(subscription.expires_at);
        const daysLeft = differenceInDays(expiresAt, new Date());
        
        setStatus({
          type: "subscription",
          expiresAt,
          daysLeft,
        });
        setLoading(false);
        return;
      }

      // Check profile for trial or authorization
      const { data: profile } = await supabase
        .from("profiles")
        .select("trial_ends_at, authorized")
        .eq("user_id", user?.id)
        .single();

      if (profile?.authorized) {
        // User is authorized by admin, no notification needed
        setStatus(null);
        setLoading(false);
        return;
      }

      if (profile?.trial_ends_at) {
        const trialEndsAt = new Date(profile.trial_ends_at);
        if (!isPast(trialEndsAt)) {
          const daysLeft = differenceInDays(trialEndsAt, new Date());
          setStatus({
            type: "trial",
            expiresAt: trialEndsAt,
            daysLeft,
          });
        } else {
          setStatus({
            type: "expired",
            expiresAt: null,
            daysLeft: 0,
          });
        }
      }
    } catch (error) {
      console.error("Error checking subscription status:", error);
    } finally {
      setLoading(false);
    }
  };

  // Don't show notification in these cases
  if (loading || dismissed || !status) return null;
  
  // Only show notification if expiring within 7 days (or already expired)
  if (status.type !== "expired" && status.daysLeft > 7) return null;

  const getNotificationContent = () => {
    if (status.type === "expired") {
      return {
        icon: AlertCircle,
        title: "Assinatura Expirada",
        description: "Sua assinatura expirou. Renove agora para continuar usando o FlexPro.",
        variant: "destructive" as const,
        buttonText: "Renovar Agora",
      };
    }

    if (status.daysLeft <= 3) {
      return {
        icon: AlertCircle,
        title: status.type === "trial" ? "Período de Teste Acabando!" : "Assinatura Expirando!",
        description: status.daysLeft === 0 
          ? `Seu ${status.type === "trial" ? "período de teste" : "assinatura"} expira hoje!`
          : `Seu ${status.type === "trial" ? "período de teste" : "assinatura"} expira em ${status.daysLeft} dia${status.daysLeft > 1 ? "s" : ""}.`,
        variant: "destructive" as const,
        buttonText: "Renovar Agora",
      };
    }

    return {
      icon: Clock,
      title: status.type === "trial" ? "Período de Teste" : "Assinatura",
      description: `Sua ${status.type === "trial" ? "período de teste" : "assinatura"} expira em ${status.daysLeft} dias. Renove para não perder acesso.`,
      variant: "default" as const,
      buttonText: "Ver Opções",
    };
  };

  const content = getNotificationContent();
  const Icon = content.icon;

  return (
    <Alert variant={content.variant} className="relative mb-4">
      <Icon className="h-4 w-4" />
      <AlertTitle className="pr-8">{content.title}</AlertTitle>
      <AlertDescription className="flex flex-col sm:flex-row sm:items-center gap-3 mt-2">
        <span className="flex-1">{content.description}</span>
        <div className="flex gap-2">
          <Button 
            size="sm" 
            variant={content.variant === "destructive" ? "outline" : "default"}
            onClick={() => navigate("/perfil")}
            className="whitespace-nowrap"
          >
            <CreditCard className="h-4 w-4 mr-1" />
            {content.buttonText}
          </Button>
        </div>
      </AlertDescription>
      <Button
        variant="ghost"
        size="icon"
        className="absolute top-2 right-2 h-6 w-6"
        onClick={() => setDismissed(true)}
      >
        <X className="h-4 w-4" />
      </Button>
    </Alert>
  );
};
