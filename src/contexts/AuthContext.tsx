import { createContext, useContext, useEffect, useState, ReactNode } from "react";
import { Session, User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { useNavigate } from "react-router-dom";

interface AuthContextType {
  session: Session | null;
  user: User | null;
  isLoading: boolean;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return context;
};

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    console.log("🔐 AuthProvider: Inicializando...");

    // Configurar listener PRIMEIRO
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, session) => {
        console.log("🔄 Auth state changed:", event, "session:", !!session);
        
        // Atualizar estados de forma síncrona
        setSession(session);
        setUser(session?.user ?? null);

        // Lidar com eventos específicos
        if (event === "SIGNED_OUT") {
          console.log("👋 Usuário deslogado, redirecionando...");
          setTimeout(() => navigate("/auth"), 0);
        } else if (event === "TOKEN_REFRESHED") {
          console.log("✅ Token renovado com sucesso");
        } else if (event === "SIGNED_IN") {
          console.log("👤 Usuário logado");
        }
      }
    );

    // DEPOIS verificar sessão existente
    supabase.auth.getSession().then(({ data: { session }, error }) => {
      if (error) {
        console.error("❌ Erro ao obter sessão:", error);
      }
      console.log("📦 Sessão inicial:", !!session);
      setSession(session);
      setUser(session?.user ?? null);
      setIsLoading(false);
    });

    return () => {
      console.log("🔌 AuthProvider: Cleanup");
      subscription.unsubscribe();
    };
  }, [navigate]);

  const signOut = async () => {
    console.log("👋 Fazendo logout...");
    const { error } = await supabase.auth.signOut();
    if (error) {
      console.error("❌ Erro ao fazer logout:", error);
      throw error;
    }
    console.log("✅ Logout realizado");
  };

  const value = {
    session,
    user,
    isLoading,
    signOut,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
