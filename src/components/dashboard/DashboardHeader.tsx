import { useState, useEffect, useMemo, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { LogOut, Sparkles, Plus, Shield, Calculator, RefreshCw, Home, User, Clock, Menu, DollarSign, Palette, TrendingUp, ChevronUp, CalendarDays } from "lucide-react";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { supabase } from "@/integrations/supabase/client";
import { useNavigate } from "react-router-dom";
import { AppearanceMenu } from "@/components/AppearanceMenu";
import { NotificationsBell } from "@/components/NotificationsBell";
import { useAppearance } from "@/hooks/useAppearance";


interface DashboardHeaderProps {
  onSignOut: () => void;
  onOpenPoupaFlex: () => void;
  onOpenNewTransaction: () => void;
  onOpenChat: () => void;
  onRefresh: () => void;
  isSigningOut?: boolean;
}

export const DashboardHeader = ({
  onSignOut,
  onOpenPoupaFlex,
  onOpenNewTransaction,
  onOpenChat,
  onRefresh,
  isSigningOut = false,
}: DashboardHeaderProps) => {
  const navigate = useNavigate();
  const [isAdmin, setIsAdmin] = useState(false);
  const [isCheckingAdmin, setIsCheckingAdmin] = useState(true);
  const [trialInfo, setTrialInfo] = useState<{ daysRemaining: number; hoursRemaining: number; isInTrial: boolean; isSubscriber: boolean } | null>(null);
  const [profile, setProfile] = useState<any>(null);

  const fetchProfile = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (user) {
      const { data } = await supabase.from('profiles').select('*').eq('user_id', user.id).maybeSingle();
      setProfile(data);
    }
  }, []);

  useEffect(() => {
    fetchProfile();
    checkAdminStatus();
    checkTrialStatus();

    // Inscrição para mudanças em tempo real na tabela profiles
    const channel = supabase
      .channel('profile_changes')
      .on('postgres_changes', 
        { event: 'UPDATE', schema: 'public', table: 'profiles' }, 
        () => fetchProfile()
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [fetchProfile]);

  const businessLogo = useMemo(() => {
    if (profile?.custom_logo_url) {
      return `${profile.custom_logo_url}?v=${new Date(profile.updated_at || Date.now()).getTime()}`;
    }
    return null;
  }, [profile]);

  const checkTrialStatus = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data: profile } = await supabase
        .from("profiles")
        .select("authorized, trial_ends_at")
        .eq("user_id", user.id)
        .maybeSingle();

      if (profile?.authorized) {
        // User is a subscriber
        setTrialInfo({ daysRemaining: 0, hoursRemaining: 0, isInTrial: false, isSubscriber: true });
        return;
      }

      if (profile?.trial_ends_at) {
        const trialEndsAt = new Date(profile.trial_ends_at);
        const now = new Date();
        const msRemaining = trialEndsAt.getTime() - now.getTime();
        
        if (msRemaining > 0) {
          const hoursRemaining = Math.floor(msRemaining / (1000 * 60 * 60));
          const daysRemaining = Math.floor(hoursRemaining / 24);
          setTrialInfo({ daysRemaining, hoursRemaining, isInTrial: true, isSubscriber: false });
        } else {
          setTrialInfo({ daysRemaining: 0, hoursRemaining: 0, isInTrial: false, isSubscriber: false });
        }
      }
    } catch (error) {
      console.error("Error checking trial status:", error);
    }
  };

  const checkAdminStatus = async () => {
    try {
      console.log("🔍 Checking admin status...");
      setIsCheckingAdmin(true);

      const { data: { user } } = await supabase.auth.getUser();

      if (!user) {
        console.log("❌ No user found");
        setIsAdmin(false);
        setIsCheckingAdmin(false);
        return;
      }

      console.log("👤 User ID:", user.id);

      // Retry logic com 3 tentativas
      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          console.log(`🔄 Tentativa ${attempt + 1}/3 para verificar admin...`);

          // Query com timeout de 10 segundos
          const queryPromise = supabase
            .from("user_roles")
            .select("role")
            .eq("user_id", user.id)
            .eq("role", "admin")
            .maybeSingle();

          const timeoutPromise = new Promise((_, reject) => 
            setTimeout(() => reject(new Error("Admin check timeout")), 10000)
          );

          const result = await Promise.race([queryPromise, timeoutPromise]) as any;
          const { data: roles, error } = result;
          
          console.log("📋 Admin role check result:", { roles, error, attempt: attempt + 1 });

          if (error) {
            throw error;
          }

          // Sucesso!
          if (roles) {
            console.log("✅ User IS admin");
            setIsAdmin(true);
          } else {
            console.log("ℹ️ User is NOT admin");
            setIsAdmin(false);
          }
          
          setIsCheckingAdmin(false);
          return;

        } catch (attemptError) {
          console.error(`❌ Tentativa ${attempt + 1} falhou:`, attemptError);
          
          if (attempt === 2) {
            // Última tentativa falhou
            console.error("💥 Todas as tentativas falharam, assumindo não-admin");
            setIsAdmin(false);
            setIsCheckingAdmin(false);
            return;
          }
          
          // Aguardar antes de tentar novamente (backoff exponencial)
          const delay = Math.pow(2, attempt) * 1000;
          console.log(`⏳ Aguardando ${delay}ms antes de tentar novamente...`);
          await new Promise(r => setTimeout(r, delay));
        }
      }
    } catch (error) {
      console.error("💥 Error in checkAdminStatus:", error);
      setIsAdmin(false);
      setIsCheckingAdmin(false);
    }
  };
  const getStatusBadge = () => {
    if (!trialInfo) return null;

    // Subscriber - no badge needed
    if (trialInfo.isSubscriber) {
      return null;
    }

    // Trial badge
    if (!trialInfo.isInTrial) return null;

    const { daysRemaining, hoursRemaining } = trialInfo;
    const isUrgent = hoursRemaining <= 24;
    
    let text = "";
    if (daysRemaining > 0) {
      text = `${daysRemaining}d restantes`;
    } else if (hoursRemaining > 0) {
      text = `${hoursRemaining}h restantes`;
    } else {
      text = "Expirando...";
    }

    return (
      <Badge 
        variant={isUrgent ? "destructive" : "secondary"}
        className={`gap-1 cursor-pointer hover:opacity-80 transition-opacity ${isUrgent ? "animate-pulse" : ""}`}
        onClick={() => navigate("/perfil")}
      >
        <Clock className={`h-3 w-3 ${isUrgent ? "animate-spin" : ""}`} style={isUrgent ? { animationDuration: "3s" } : undefined} />
        <span className="text-xs">Trial: {text}</span>
      </Badge>
    );
  };

  return (
    <>
    <header className="border-b border-slate-800 bg-slate-950/70 backdrop-blur-xl sticky top-0 z-40">
      <div className="container mx-auto px-3 md:px-4 py-3 md:py-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-3 min-w-0 flex-shrink-0 ml-1">
            {profile?.custom_logo_url ? (
              <img src={businessLogo} alt="Logo" className="h-9 w-9 md:h-10 md:w-10 object-contain rounded-xl flex-shrink-0" />
            ) : (
              <div className="bg-gradient-to-tr from-blue-600 to-emerald-500 p-2 md:p-2.5 rounded-xl shadow-[0_0_20px_rgba(59,130,246,0.3)] flex-shrink-0">
                <DollarSign className="h-5 w-5 md:h-6 md:w-6 text-white" strokeWidth={2.5} />
              </div>
            )}
            <div className="flex flex-col leading-tight min-w-0">
              <span className="font-bold text-white text-xs sm:text-sm md:text-base whitespace-nowrap tracking-tight">
                Flex Pro <span className="text-emerald-400 font-normal">Gestão</span>
              </span>
              {getStatusBadge() && (
                <div className="mt-0.5 scale-90 origin-left">{getStatusBadge()}</div>
              )}
            </div>
          </div>


          {/* Desktop buttons */}
          <div className="hidden md:flex items-center gap-2 mr-auto ml-4">
            <Button onClick={() => navigate("/perfil")} variant="ghost" size="sm" className="gap-2 h-10">
              <User className="h-4 w-4" />
              <span className="hidden lg:inline">Perfil</span>
            </Button>
            <Button onClick={() => navigate("/")} variant="ghost" size="sm" className="gap-2 h-10">
              <Home className="h-4 w-4" />
              <span className="hidden lg:inline">Início</span>
            </Button>
            {!isCheckingAdmin && isAdmin && (
              <Button onClick={() => navigate("/admin")} variant="outline" size="sm" className="gap-2 h-10">
                <Shield className="h-4 w-4" />
                <span className="hidden lg:inline">Admin</span>
              </Button>
            )}
            <Button onClick={() => navigate("/financial-center")} variant="outline" size="sm" className="gap-2 h-10">
              <Calculator className="h-4 w-4" />
              <span className="hidden lg:inline">Centro Financeiro</span>
            </Button>
            <Button onClick={() => navigate("/gestao")} variant="outline" size="sm" className="gap-2 h-10">
              <CalendarDays className="h-4 w-4" />
              <span className="hidden lg:inline">Gestão</span>
            </Button>
            <Button onClick={() => navigate("/simulador")} variant="outline" size="sm" className="gap-2 h-10">
              <Calculator className="h-4 w-4" />
              <span className="hidden lg:inline">Simulador</span>
            </Button>
            <Button onClick={onOpenChat} variant="outline" size="sm" className="gap-2 h-10">
              <Sparkles className="h-4 w-4" />
              <span className="hidden lg:inline">Assistente IA</span>
            </Button>
            <Button onClick={onOpenNewTransaction} size="sm" className="gap-2 h-10">
              <Plus className="h-4 w-4" />
              <span className="hidden lg:inline">Novo</span>
            </Button>
            <NotificationsBell />
            <AppearanceMenu />

            <Button 
              onClick={onSignOut} 
              variant="ghost" 
              size="sm" 
              className="gap-2 h-10"
              disabled={isSigningOut}
            >
              {isSigningOut ? (
                <>
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-current"></div>
                  <span className="hidden lg:inline">Saindo...</span>
                </>
              ) : (
                <>
                  <LogOut className="h-4 w-4" />
                  <span className="hidden lg:inline">Sair</span>
                </>
              )}
            </Button>
          </div>

          {/* Mobile top actions (menu movido para a barra inferior) */}
          <div className="flex md:hidden items-center gap-2">
            <NotificationsBell />
          </div>
        </div>
      </div>
    </header>

    {/* Mobile bottom navigation */}
    <nav className="md:hidden fixed bottom-0 inset-x-0 z-50 border-t border-slate-800 bg-slate-950/90 backdrop-blur-xl pb-[env(safe-area-inset-bottom)]">
        <div className="grid grid-cols-5">
          <button onClick={() => navigate("/")} className="flex flex-col items-center gap-0.5 py-2 text-[10px] text-slate-300 active:text-emerald-400">
            <Home className="h-5 w-5" />
            Início
          </button>
          <button onClick={() => navigate("/simulador")} className="flex flex-col items-center gap-0.5 py-2 text-[10px] text-slate-300 active:text-emerald-400">
            <Calculator className="h-5 w-5" />
            Simulador
          </button>
          <button onClick={() => navigate("/financial-center")} className="flex flex-col items-center gap-0.5 py-2 text-[10px] text-slate-300 active:text-emerald-400">
            <TrendingUp className="h-5 w-5" />
            Mercado
          </button>
          <button onClick={onOpenChat} className="flex flex-col items-center gap-0.5 py-2 text-[10px] text-slate-300 active:text-emerald-400">
            <Sparkles className="h-5 w-5" />
            Assistente
          </button>
          <Sheet>
            <SheetTrigger asChild>
              <button className="flex flex-col items-center gap-0.5 py-2 text-[10px] text-slate-300 active:text-emerald-400">
                <ChevronUp className="h-5 w-5" />
                Menu
              </button>
            </SheetTrigger>
            <SheetContent side="bottom" className="rounded-t-3xl bg-slate-950 border-slate-800 pb-8">
              <SheetHeader>
                <SheetTitle className="text-white text-center">Menu</SheetTitle>
              </SheetHeader>
              <div className="grid gap-2 mt-4">
                <Button onClick={onOpenNewTransaction} className="w-full justify-start gap-3 h-12">
                  <Plus className="h-5 w-5" /> Novo Lançamento
                </Button>
                <Button onClick={() => navigate("/gestao")} variant="outline" className="w-full justify-start gap-3 h-12">
                  <CalendarDays className="h-5 w-5" /> Agenda, Clientes e Estoque
                </Button>
                <Button onClick={() => navigate("/perfil")} variant="outline" className="w-full justify-start gap-3 h-12">
                  <User className="h-5 w-5" /> Perfil
                </Button>
                {!isCheckingAdmin && isAdmin && (
                  <Button onClick={() => navigate("/admin")} variant="outline" className="w-full justify-start gap-3 h-12">
                    <Shield className="h-5 w-5" /> Admin
                  </Button>
                )}
                <div className="flex items-center justify-between rounded-lg border border-border px-3 h-12">
                  <span className="text-sm text-muted-foreground">Aparência</span>
                  <AppearanceMenu />
                </div>
                <Button onClick={onSignOut} variant="ghost" disabled={isSigningOut} className="w-full justify-start gap-3 h-12 text-red-400 hover:text-red-300">
                  <LogOut className="h-5 w-5" /> {isSigningOut ? "Saindo..." : "Sair"}
                </Button>
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </nav>
    </>
  );
};