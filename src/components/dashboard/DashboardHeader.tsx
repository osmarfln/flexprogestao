import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { LogOut, Sparkles, Plus, Shield, Calculator, RefreshCw } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useNavigate } from "react-router-dom";
import flexProLogo from "@/assets/flexpro-logo.png";

interface DashboardHeaderProps {
  onSignOut: () => void;
  onOpenPoupaFlex: () => void;
  onOpenNewTransaction: () => void;
  onOpenChat: () => void;
  onRefresh: () => void;
}

export const DashboardHeader = ({
  onSignOut,
  onOpenPoupaFlex,
  onOpenNewTransaction,
  onOpenChat,
  onRefresh,
}: DashboardHeaderProps) => {
  const navigate = useNavigate();
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    checkAdminStatus();
  }, []);

  const checkAdminStatus = async () => {
    try {
      console.log("🔍 Checking admin status...");
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        console.log("❌ No user found");
        return;
      }

      console.log("👤 User ID:", user.id);

      // Adicionar timeout de 3 segundos para a query
      const queryPromise = supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", user.id)
        .eq("role", "admin")
        .maybeSingle();

      const timeoutPromise = new Promise((_, reject) => 
        setTimeout(() => reject(new Error("Admin check timeout")), 3000)
      );

      const result = await Promise.race([queryPromise, timeoutPromise])
        .catch(err => {
          console.error("⏱️ Admin query timed out:", err);
          return { data: null, error: err };
        });

      const { data: roles, error } = result as any;
      
      console.log("📋 Admin role check result:", { roles, error });

      if (error) {
        console.error("❌ Error checking admin role:", error);
        // Em caso de timeout, assumir que não é admin para segurança
        setIsAdmin(false);
        return;
      }

      const hasAdminRole = !!roles;
      console.log(hasAdminRole ? "✅ User IS admin" : "ℹ️ User is NOT admin");
      setIsAdmin(hasAdminRole);
    } catch (error) {
      console.error("💥 Unexpected error checking admin status:", error);
      setIsAdmin(false);
    }
  };
  console.log("📱 Header rendering with logo:", flexProLogo);

  return (
    <header className="border-b border-border bg-card sticky top-0 z-40">
      <div className="container mx-auto px-3 md:px-4 py-3 md:py-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 md:gap-3">
            <img 
              src={flexProLogo} 
              alt="FlexPro Logo" 
              className="h-10 w-auto md:h-12 object-contain"
              onError={(e) => {
                console.error("❌ Erro ao carregar logo");
                e.currentTarget.style.display = 'none';
              }}
              onLoad={() => console.log("✅ Logo carregada com sucesso")}
            />
          </div>

          <div className="flex items-center gap-1 md:gap-2">
            {isAdmin && (
              <Button onClick={() => navigate("/admin")} variant="outline" size="sm" className="gap-2 h-9 md:h-10">
                <Shield className="h-4 w-4" />
                <span className="hidden md:inline">Admin</span>
              </Button>
            )}
            <Button onClick={onRefresh} variant="ghost" size="sm" className="gap-2 h-9 md:h-10">
              <RefreshCw className="h-4 w-4" />
              <span className="hidden md:inline">Recarregar</span>
            </Button>
            <Button onClick={() => navigate("/financial-center")} variant="outline" size="sm" className="gap-2 h-9 md:h-10">
              <Calculator className="h-4 w-4" />
              <span className="hidden lg:inline">Centro</span>
            </Button>
            <Button onClick={onOpenChat} variant="outline" size="sm" className="gap-2 h-9 md:h-10">
              <Sparkles className="h-4 w-4" />
              <span className="hidden lg:inline">Assistente</span>
            </Button>
            <Button onClick={onOpenNewTransaction} size="sm" className="gap-2 h-9 md:h-10">
              <Plus className="h-4 w-4" />
              <span className="hidden md:inline">Novo</span>
            </Button>
            <Button onClick={onOpenPoupaFlex} variant="secondary" size="sm" className="gap-2 h-9 md:h-10">
              <Sparkles className="h-4 w-4" />
              <span className="hidden lg:inline">Poupa Flex</span>
            </Button>
            <Button onClick={onSignOut} variant="ghost" size="sm" className="gap-2 h-9 md:h-10">
              <LogOut className="h-4 w-4" />
              <span className="hidden lg:inline">Sair</span>
            </Button>
          </div>
        </div>
      </div>
    </header>
  );
};