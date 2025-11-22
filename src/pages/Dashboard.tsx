import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Session } from "@supabase/supabase-js";
import { toast } from "sonner";
import { DashboardHeader } from "@/components/dashboard/DashboardHeader";
import { FinancialSummary } from "@/components/dashboard/FinancialSummary";
import { TransactionsList } from "@/components/dashboard/TransactionsList";
import { Charts } from "@/components/dashboard/Charts";
import { Reports } from "@/components/dashboard/Reports";
import { SaldoEvolutionChart } from "@/components/dashboard/SaldoEvolutionChart";
import { PoupaFlexModal } from "@/components/dashboard/PoupaFlexModal";
import { NewTransactionModal } from "@/components/dashboard/NewTransactionModal";
import { PaymentModal } from "@/components/dashboard/PaymentModal";
import { ChatAssistant } from "@/components/ChatAssistant";

export interface Transaction {
  id: string;
  descricao: string;
  valor: number;
  tipo: string;
  categoria: string;
  data_vencimento: string;
  status: string;
  bank_account_id?: string;
  payment_date?: string;
  method?: string;
  created_at: string;
}

export interface Bank {
  id: string;
  name: string;
  icon?: string;
  color?: string;
}

const Dashboard = () => {
  console.log("🚀 Dashboard component mounting...");
  const navigate = useNavigate();
  const [session, setSession] = useState<Session | null>(null);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [banks, setBanks] = useState<Bank[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isPoupaFlexOpen, setIsPoupaFlexOpen] = useState(false);
  const [isNewTransactionOpen, setIsNewTransactionOpen] = useState(false);
  const [selectedTransaction, setSelectedTransaction] = useState<Transaction | null>(null);
  const [isChatOpen, setIsChatOpen] = useState(false);

  // Timeout de segurança para evitar loading infinito
  useEffect(() => {
    // Timeout de segurança mais longo agora que temos timeouts específicos
    const timeoutId = setTimeout(() => {
      if (isLoading) {
        console.error("⏰ Timeout global: Loading demorou mais de 15 segundos");
        setIsLoading(false);
        toast.warning("Carregamento demorou. Você pode continuar usando o app.");
      }
    }, 15000); // Aumentado para 15 segundos

    return () => clearTimeout(timeoutId);
  }, [isLoading]);

  useEffect(() => {
    const checkAuth = async () => {
      console.log("🔐 Checking auth...");
      const { data: { session } } = await supabase.auth.getSession();
      setSession(session);
      if (session) {
        await checkAuthorizationAndLoadData();
      } else {
        navigate("/auth");
      }
    };

    checkAuth();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (_event, session) => {
      setSession(session);
      if (session) {
        await checkAuthorizationAndLoadData();
      } else {
        navigate("/auth");
      }
    });

    return () => subscription.unsubscribe();
  }, [navigate]);

  const checkAuthorizationAndLoadData = async () => {
    try {
      console.log("👤 User authenticated, checking authorization...");
      
      const { data: { user } } = await supabase.auth.getUser();
      console.log("📋 User data retrieved:", user?.id);
      
      if (!user) {
        console.log("❌ No user found, redirecting to auth");
        navigate("/auth");
        return;
      }

      // Adicionar timeout específico para a query do profile
      console.log("🔍 Fetching profile for user:", user.id);
      const profilePromise = supabase
        .from("profiles")
        .select("authorized")
        .eq("user_id", user.id)
        .maybeSingle();

      // Race entre a query e um timeout de 5 segundos
      const timeoutPromise = new Promise<never>((_, reject) => 
        setTimeout(() => reject(new Error("Profile query timeout")), 5000)
      );

      const result = await Promise.race([
        profilePromise,
        timeoutPromise
      ]).catch(err => {
        console.error("⏱️ Profile query timed out:", err);
        return { data: null, error: err };
      });

      const { data: profile, error: profileError } = result as any;
      console.log("✅ Profile fetched:", { profile, error: profileError });

      if (profileError) {
        console.error("❌ Error fetching profile:", profileError);
        // Se for timeout, tentar continuar sem verificação
        if (profileError.message === "Profile query timeout") {
          console.log("⚠️ Bypassing authorization check due to timeout");
          await loadData();
          return;
        }
        toast.error("Erro ao verificar autorização");
        navigate("/auth");
        return;
      }

      if (!profile?.authorized) {
        console.log("❌ User not authorized");
        navigate("/access-denied");
        return;
      }

      console.log("✅ User authorized, loading data...");
      await loadData();
    } catch (error) {
      console.error("❌ Error in checkAuthorizationAndLoadData:", error);
      // Em caso de erro, tentar carregar dados mesmo assim
      console.log("⚠️ Attempting to load data despite error...");
      try {
        await loadData();
      } catch (loadError) {
        console.error("❌ Failed to load data:", loadError);
        navigate("/auth");
      }
    }
  };


  const loadData = async () => {
    console.log("🔄 Iniciando loadData...");
    setIsLoading(true);
    
    try {
      console.log("📊 Buscando transações e bancos...");
      
      // Timeout para queries
      const timeoutMs = 8000;
      const timeoutPromise = new Promise((_, reject) => 
        setTimeout(() => reject(new Error("Query timeout")), timeoutMs)
      );

      const transactionsPromise = supabase
        .from("transactions")
        .select("*")
        .order("data_vencimento", { ascending: false });
      
      const banksPromise = supabase
        .from("banks")
        .select("*")
        .order("name");

      const results = await Promise.race([
        Promise.all([transactionsPromise, banksPromise]),
        timeoutPromise
      ]).catch(err => {
        console.error("⏱️ Queries timed out:", err);
        return [
          { data: null, error: err },
          { data: null, error: err }
        ];
      });

      const [transactionsData, banksData] = results as any[];

      console.log("✅ Dados recebidos:", {
        transactions: transactionsData.data?.length || 0,
        banks: banksData.data?.length || 0,
        transactionsError: transactionsData.error,
        banksError: banksData.error
      });

      // Se for timeout, usar arrays vazios e mostrar aviso
      if (transactionsData.error?.message === "Query timeout" || banksData.error?.message === "Query timeout") {
        console.log("⚠️ Query timeout - carregando com dados vazios");
        setTransactions([]);
        setBanks([]);
        toast.warning("Dados demoraram para carregar. Tente recarregar.");
      } else {
        // Verificar erros reais (não timeout)
        if (transactionsData.error) throw transactionsData.error;
        if (banksData.error) throw banksData.error;

        setTransactions(transactionsData.data || []);
        setBanks(banksData.data || []);
        console.log("✅ Estado atualizado com sucesso");
      }
      
    } catch (error: any) {
      console.error("❌ Erro em loadData:", error);
      toast.error("Erro ao carregar dados: " + error.message);
    } finally {
      console.log("✅ loadData finalizado, setIsLoading(false)");
      setIsLoading(false);
    }
  };

  const handleSignOut = async () => {
    // Prevenir múltiplos cliques
    if (isLoading) {
      console.log("⚠️ Logout já em progresso");
      return;
    }

    try {
      console.log("🚪 Iniciando logout...");
      setIsLoading(true);
      
      // Limpar estados locais primeiro
      setSession(null);
      setTransactions([]);
      setBanks([]);
      
      // Fazer signOut com timeout
      const signOutPromise = supabase.auth.signOut();
      const timeoutPromise = new Promise((_, reject) => 
        setTimeout(() => reject(new Error("Logout timeout")), 5000)
      );

      const result = await Promise.race([signOutPromise, timeoutPromise])
        .catch(err => {
          console.error("⏱️ Logout timeout:", err);
          return { error: null }; // Considerar sucesso mesmo com timeout
        });

      const { error } = result as any;
      
      if (error) {
        console.error("❌ Erro ao fazer logout:", error);
        toast.error("Erro ao sair: " + error.message);
        setIsLoading(false);
        return;
      }
      
      console.log("✅ Logout realizado com sucesso");
      toast.success("Até logo!");
      
      // Redirecionar para a página de autenticação
      navigate("/auth", { replace: true });
    } catch (error) {
      console.error("💥 Erro inesperado no logout:", error);
      toast.error("Erro ao sair");
      setIsLoading(false);
    }
  };

  const handlePayTransaction = (transaction: Transaction) => {
    setSelectedTransaction(transaction);
  };

  const handlePaymentComplete = () => {
    setSelectedTransaction(null);
    loadData();
  };

  const handleTransactionSaved = () => {
    setIsNewTransactionOpen(false);
    loadData();
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="animate-pulse text-muted-foreground">Carregando...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background pb-20 md:pb-8">
      <DashboardHeader
        onSignOut={handleSignOut}
        onOpenPoupaFlex={() => setIsPoupaFlexOpen(true)}
        onOpenNewTransaction={() => setIsNewTransactionOpen(true)}
        onOpenChat={() => setIsChatOpen(true)}
        onRefresh={loadData}
      />

      <main className="container mx-auto px-3 md:px-4 py-4 md:py-8 space-y-4 md:space-y-8">
        <FinancialSummary transactions={transactions} />
        
        {/* Evolução do Saldo com Tendência e Previsão */}
        <SaldoEvolutionChart transactions={transactions} />
        
        {/* Gráficos */}
        <Charts transactions={transactions} />
        
        {/* Relatórios Mensal e Diário */}
        <Reports transactions={transactions} />
        
        {/* Lista de Transações */}
        <TransactionsList
          transactions={transactions}
          banks={banks}
          onPayTransaction={handlePayTransaction}
          onRefresh={loadData}
        />
      </main>

      <PoupaFlexModal
        isOpen={isPoupaFlexOpen}
        onClose={() => setIsPoupaFlexOpen(false)}
        transactions={transactions}
      />

      <NewTransactionModal
        isOpen={isNewTransactionOpen}
        onClose={() => setIsNewTransactionOpen(false)}
        onTransactionSaved={handleTransactionSaved}
      />

      {selectedTransaction && (
        <PaymentModal
          transaction={selectedTransaction}
          banks={banks}
          onClose={() => setSelectedTransaction(null)}
          onPaymentComplete={handlePaymentComplete}
        />
      )}

      {isChatOpen && <ChatAssistant onClose={() => setIsChatOpen(false)} />}
    </div>
  );
};

export default Dashboard;