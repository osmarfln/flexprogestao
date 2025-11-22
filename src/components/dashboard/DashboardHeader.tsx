import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Wallet, LogOut, Sparkles, Plus, Shield } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useNavigate } from "react-router-dom";

interface DashboardHeaderProps {
  onSignOut: () => void;
  onOpenPoupaFlex: () => void;
  onOpenNewTransaction: () => void;
}

export const DashboardHeader = ({
  onSignOut,
  onOpenPoupaFlex,
  onOpenNewTransaction,
}: DashboardHeaderProps) => {
  const navigate = useNavigate();
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    checkAdminStatus();
  }, []);

  const checkAdminStatus = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data: roles } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", user.id)
        .eq("role", "admin")
        .single();

      setIsAdmin(!!roles);
    } catch (error) {
      console.error("Error checking admin status:", error);
    }
  };
  return (
    <header className="border-b border-border bg-card sticky top-0 z-40">
      <div className="container mx-auto px-3 md:px-4 py-3 md:py-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 md:gap-3">
            <div className="p-1.5 md:p-2 bg-primary rounded-lg">
              <Wallet className="h-5 w-5 md:h-6 md:w-6 text-primary-foreground" />
            </div>
            <div>
              <h1 className="text-lg md:text-2xl font-bold text-foreground">Flex Pro</h1>
              <p className="text-xs md:text-sm text-muted-foreground hidden sm:block">Gestão Financeira Inteligente</p>
            </div>
          </div>

          <div className="flex items-center gap-1 md:gap-2">
            {isAdmin && (
              <Button onClick={() => navigate("/admin")} variant="outline" size="sm" className="gap-2 h-9 md:h-10">
                <Shield className="h-4 w-4" />
                <span className="hidden md:inline">Admin</span>
              </Button>
            )}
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