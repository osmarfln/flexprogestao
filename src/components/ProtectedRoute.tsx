import { ReactNode, useEffect, useState } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Loader2 } from "lucide-react";

interface ProtectedRouteProps {
  children: ReactNode;
}

export const ProtectedRoute = ({ children }: ProtectedRouteProps) => {
  const { user, isLoading } = useAuth();
  const location = useLocation();
  const [isCheckingAccess, setIsCheckingAccess] = useState(true);
  const [hasAccess, setHasAccess] = useState(false);

  useEffect(() => {
    const checkAccess = async () => {
      if (!user) {
        setIsCheckingAccess(false);
        return;
      }

      // Skip access check for profile page (allow expired users to access)
      if (location.pathname === "/perfil") {
        setHasAccess(true);
        setIsCheckingAccess(false);
        return;
      }

      try {
        const { data: profile } = await supabase
          .from("profiles")
          .select("authorized, trial_ends_at")
          .eq("user_id", user.id)
          .maybeSingle();

        const trialEndsAt = profile?.trial_ends_at ? new Date(profile.trial_ends_at) : null;
        const isInTrial = trialEndsAt && trialEndsAt > new Date();
        const isAuthorized = profile?.authorized;

        setHasAccess(isAuthorized || isInTrial);
      } catch (error) {
        console.error("Error checking access:", error);
        setHasAccess(false);
      } finally {
        setIsCheckingAccess(false);
      }
    };

    if (!isLoading) {
      checkAccess();
    }
  }, [user, isLoading, location.pathname]);

  if (isLoading || isCheckingAccess) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!user) {
    console.log("🔒 Usuário não autenticado, redirecionando para /auth");
    return <Navigate to="/auth" replace />;
  }

  // Redirect to trial-expired if no access (except for profile page)
  if (!hasAccess && location.pathname !== "/perfil") {
    console.log("🔒 Acesso bloqueado - trial expirado ou não autorizado");
    return <Navigate to="/trial-expired" replace />;
  }

  return <>{children}</>;
};
