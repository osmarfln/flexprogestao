import { useEffect, useState, useRef, useMemo } from "react";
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

import { NewTransactionModal } from "@/components/dashboard/NewTransactionModal";
import { PaymentModal } from "@/components/dashboard/PaymentModal";
import { ChatAssistant } from "@/components/ChatAssistant";
import { VoiceTransactionButton } from "@/components/dashboard/VoiceTransactionButton";
import { Footer } from "@/components/Footer";
import DueDateNotifications from "@/components/dashboard/DueDateNotifications";
import { SubscriptionExpiryNotification } from "@/components/dashboard/SubscriptionExpiryNotification";
import { WelcomeCard } from "@/components/dashboard/WelcomeCard";
import dollarWatermark from "@/assets/dollar-watermark.png";
import { differenceInDays, startOfMonth, endOfMonth, format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { ChevronLeft, ChevronRight, Calendar } from "lucide-react";
import { Button } from "@/components/ui/button";

// Helper para converter string de data para Date local (evita problemas de fuso horário)
const parseLocalDate = (dateString: string): Date => {
  const [year, month, day] = dateString.split('-').map(Number);
  return new Date(year, month - 1, day);
};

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
  agency?: string;
  account_number?: string;
  attachment_path?: string;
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
  const [allTransactions, setAllTransactions] = useState<Transaction[]>([]);
  const [banks, setBanks] = useState<Bank[]>([]);
  const [userName, setUserName] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [loadingProgress, setLoadingProgress] = useState("Iniciando...");
  
  const [isNewTransactionOpen, setIsNewTransactionOpen] = useState(false);
  const [selectedTransaction, setSelectedTransaction] = useState<Transaction | null>(null);
  const [isChatOpen, setIsChatOpen] = useState(false);
  
  // Estado para controle do mês selecionado
  const [selectedMonth, setSelectedMonth] = useState<Date>(new Date());
  
  // Refs para prevenir múltiplas montagens
  const isInitializingRef = useRef(false);
  const hasLoadedDataRef = useRef(false);
  
  // Filtrar transações pelo mês selecionado
  const transactions = useMemo(() => {
    const monthStart = startOfMonth(selectedMonth);
    const monthEnd = endOfMonth(selectedMonth);
    
    return allTransactions.filter((t) => {
      const transactionDate = parseLocalDate(t.data_vencimento);
      return transactionDate >= monthStart && transactionDate <= monthEnd;
    });
  }, [allTransactions, selectedMonth]);
  
  // Navegação entre meses
  const goToPreviousMonth = () => {
    setSelectedMonth(prev => new Date(prev.getFullYear(), prev.getMonth() - 1, 1));
  };
  
  const goToNextMonth = () => {
    setSelectedMonth(prev => new Date(prev.getFullYear(), prev.getMonth() + 1, 1));
  };
  
  const goToCurrentMonth = () => {
    setSelectedMonth(new Date());
  };
  
  // Verificar se está no mês atual
  const isCurrentMonth = useMemo(() => {
    const now = new Date();
    return selectedMonth.getMonth() === now.getMonth() && 
           selectedMonth.getFullYear() === now.getFullYear();
  }, [selectedMonth]);

  // Helper para retry com backoff exponencial
  const retryWithBackoff = async (fn: () => Promise<any>, maxRetries = 3, operation = "operação") => {
    for (let i = 0; i < maxRetries; i++) {
      try {
        return await fn();
      } catch (error) {
        console.error(`❌ Tentativa ${i + 1}/${maxRetries} falhou para ${operation}:`, error);
        if (i === maxRetries - 1) throw error;
        const delay = Math.pow(2, i) * 1000;
        console.log(`⏳ Aguardando ${delay}ms antes de tentar novamente...`);
        await new Promise(r => setTimeout(r, delay));
      }
    }
  };

  // Timeout de segurança para evitar loading infinito
  useEffect(() => {
    const timeoutId = setTimeout(() => {
      if (isLoading) {
        console.error("⏰ Timeout global: Loading demorou mais de 20 segundos");
        setIsLoading(false);
        toast.warning("Carregamento demorou. Você pode continuar usando o app.");
      }
    }, 20000);

    return () => clearTimeout(timeoutId);
  }, [isLoading]);

  // Verificar e atualizar status de transações periodicamente (a cada 1 minuto)
  useEffect(() => {
    if (!session) return;

    const updateStatusPeriodically = async () => {
      try {
        await supabase.rpc('update_overdue_transactions');
        // Recarregar apenas se não estiver fazendo refresh manual
        if (!hasLoadedDataRef.current) return;
        
        const { data } = await supabase
          .from("transactions")
          .select("*")
          .order("data_vencimento", { ascending: false });
        
        if (data) {
          setAllTransactions(data);
        }
      } catch (error) {
        console.error("Erro ao atualizar status periodicamente:", error);
      }
    };

    // Atualizar imediatamente
    updateStatusPeriodically();

    // Configurar intervalo de 1 minuto
    const intervalId = setInterval(updateStatusPeriodically, 60000);

    return () => clearInterval(intervalId);
  }, [session]);

  useEffect(() => {
    let mounted = true;
    
    const checkAuth = async () => {
      // Prevenir múltiplas execuções
      if (isInitializingRef.current) {
        console.log("⚠️ Já está inicializando, ignorando montagem duplicada");
        return;
      }
      
      isInitializingRef.current = true;
      
      try {
        console.log("🔐 Checking auth...");
        setLoadingProgress("Verificando autenticação...");
        
        const { data: { session } } = await supabase.auth.getSession();
        
        if (!mounted) return;
        
        setSession(session);
        if (session) {
          await checkAuthorizationAndLoadData();
        } else {
          navigate("/auth");
        }
      } catch (error) {
        console.error("💥 Erro na verificação de auth:", error);
        if (mounted) {
          toast.error("Erro ao carregar dados");
          navigate("/auth");
        }
      }
    };

    checkAuth();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (_event, session) => {
      if (mounted) {
        setSession(session);
        if (session && !isInitializingRef.current) {
          await checkAuthorizationAndLoadData();
        } else if (!session) {
          navigate("/auth");
        }
      }
    });

    return () => {
      mounted = false;
      isInitializingRef.current = false;
      subscription.unsubscribe();
    };
  }, [navigate]);

  const checkAuthorizationAndLoadData = async () => {
    try {
      console.log("🔍 Checking authorization...");
      setLoadingProgress("Verificando permissões...");
      
      const { data: { user } } = await supabase.auth.getUser();
      
      if (!user) {
        console.log("❌ No user found, redirecting to auth");
        navigate("/auth");
        return;
      }

      console.log("📋 User data retrieved:", user.id);

      // Query com timeout de 10s e retry
      const checkProfile = async () => {
        const profilePromise = supabase
          .from("profiles")
          .select("authorized, full_name, trial_ends_at")
          .eq("user_id", user.id)
          .maybeSingle();
        
        const timeoutPromise = new Promise((_, reject) => 
          setTimeout(() => reject(new Error("Profile check timeout")), 10000)
        );

        return await Promise.race([profilePromise, timeoutPromise]);
      };

      const { data: profile, error: profileError } = await retryWithBackoff(
        checkProfile,
        3,
        "verificação de perfil"
      ) as any;

      if (!profileError && profile?.full_name) {
        setUserName(profile.full_name);
      }

      if (profileError) {
        console.error("❌ Error fetching profile:", profileError);
        toast.error("Erro ao verificar autorização");
        navigate("/auth");
        return;
      }

      // Check if user is authorized OR in trial period
      const trialEndsAt = profile?.trial_ends_at ? new Date(profile.trial_ends_at) : null;
      const now = new Date();
      const isInTrial = trialEndsAt && trialEndsAt > now;
      const isAuthorized = profile?.authorized;

      if (!isAuthorized && !isInTrial) {
        console.log("❌ User not authorized and trial expired");
        navigate("/trial-expired");
        return;
      }

      // Show warning toast if trial is ending soon (within 24 hours)
      if (!isAuthorized && isInTrial && trialEndsAt) {
        const hoursRemaining = Math.floor((trialEndsAt.getTime() - now.getTime()) / (1000 * 60 * 60));
        const daysRemaining = Math.floor(hoursRemaining / 24);
        
        if (hoursRemaining <= 24 && hoursRemaining > 0) {
          toast.warning(
            `⚠️ Seu período de teste está chegando ao fim! Restam apenas ${hoursRemaining} horas. Assine nosso aplicativo no seu Perfil.`,
            { 
              duration: 10000,
              action: {
                label: "Assinar",
                onClick: () => navigate("/perfil")
              }
            }
          );
        } else if (daysRemaining <= 2 && daysRemaining > 0) {
          toast.warning(
            `⚠️ Seu período de teste termina em ${daysRemaining} ${daysRemaining === 1 ? 'dia' : 'dias'}. Assine nosso aplicativo no seu Perfil.`,
            { 
              duration: 8000,
              action: {
                label: "Assinar",
                onClick: () => navigate("/perfil")
              }
            }
          );
        }
      }

      console.log("✅ User authorized or in trial, loading data...");
      await loadData();
    } catch (error) {
      console.error("💥 Error in authorization check:", error);
      toast.error("Erro ao verificar autorização");
      navigate("/auth");
    }
  };


  const loadData = async () => {
    // Prevenir carregamento duplicado
    if (hasLoadedDataRef.current) {
      console.log("⚠️ Dados já carregados, ignorando chamada duplicada");
      setIsLoading(false);
      return;
    }

    try {
      console.log("📊 Loading transactions and banks...");
      setLoadingProgress("Atualizando status...");

      // Primeiro, atualizar automaticamente transações atrasadas
      try {
        const { error: updateError } = await supabase.rpc('update_overdue_transactions');
        if (updateError) {
          console.error("⚠️ Erro ao atualizar transações atrasadas:", updateError);
        } else {
          console.log("✅ Status de transações atualizado");
        }
      } catch (err) {
        console.error("⚠️ Falha ao atualizar status:", err);
      }

      setLoadingProgress("Carregando transações...");

      // Query de transações com timeout de 10s e retry
      const loadTransactions = async () => {
        const transactionsPromise = supabase
          .from("transactions")
          .select("*")
          .order("data_vencimento", { ascending: false });

        const timeoutPromise = new Promise((_, reject) =>
          setTimeout(() => reject(new Error("Transactions timeout")), 10000)
        );

        return await Promise.race([transactionsPromise, timeoutPromise]);
      };

      const transactionsResult = await retryWithBackoff(
        loadTransactions,
        3,
        "carregamento de transações"
      ).catch(err => {
        console.error("⏱️ Transactions query failed:", err);
        return { data: [], error: err };
      }) as any;

      setLoadingProgress("Carregando contas bancárias...");

      // Query de bancos com timeout de 10s e retry
      const loadBanks = async () => {
        const banksPromise = supabase
          .from("banks")
          .select("*")
          .order("name");

        const timeoutPromise = new Promise((_, reject) =>
          setTimeout(() => reject(new Error("Banks timeout")), 10000)
        );

        return await Promise.race([banksPromise, timeoutPromise]);
      };

      const banksResult = await retryWithBackoff(
        loadBanks,
        3,
        "carregamento de bancos"
      ).catch(err => {
        console.error("⏱️ Banks query failed:", err);
        return { data: [], error: err };
      }) as any;

      const { data: transactionsData, error: transactionsError } = transactionsResult;
      const { data: banksData, error: banksError } = banksResult;

      if (transactionsError) {
        console.error("❌ Error loading transactions:", transactionsError);
        toast.error("Erro ao carregar transações");
      } else {
        console.log(`✅ Loaded ${transactionsData?.length || 0} transactions`);
        setAllTransactions(transactionsData || []);
      }

      if (banksError) {
        console.error("❌ Error loading banks:", banksError);
        toast.error("Erro ao carregar bancos");
      } else {
        console.log(`✅ Loaded ${banksData?.length || 0} banks`);
        setBanks(banksData || []);
      }

      hasLoadedDataRef.current = true;
      console.log("✅ Data loaded successfully");
      
      // Verificar transações atrasadas e próximas do vencimento
      if (transactionsData && transactionsData.length > 0) {
        const today = new Date();
        
        // Verificar contas atrasadas
        const overdue = transactionsData.filter((t: Transaction) => t.status === 'atrasado');
        
        if (overdue.length > 0) {
          toast.error(`🚨 ATENÇÃO: Você tem ${overdue.length} ${overdue.length === 1 ? 'conta atrasada' : 'contas atrasadas'}!`, {
            duration: 8000,
            action: {
              label: "Ver",
              onClick: () => {
                const element = document.querySelector('[data-overdue-section]');
                element?.scrollIntoView({ behavior: 'smooth' });
              }
            }
          });
        }
        
        // Verificar contas vencendo nos próximos 3 dias
        const upcomingDue = transactionsData.filter((t: Transaction) => {
          if (t.status !== 'pendente') return false;
          const daysUntilDue = differenceInDays(parseLocalDate(t.data_vencimento), today);
          return daysUntilDue >= 0 && daysUntilDue <= 3;
        });
        
        if (upcomingDue.length > 0) {
          toast.warning(`⚠️ Você tem ${upcomingDue.length} ${upcomingDue.length === 1 ? 'conta' : 'contas'} vencendo nos próximos 3 dias!`, {
            duration: 5000,
          });
        }
      }
    } catch (error) {
      console.error("💥 Error loading data:", error);
      toast.error("Erro ao carregar dados");
    } finally {
      setIsLoading(false);
      setLoadingProgress("Concluído!");
    }
  };

  // Função para forçar refresh dos dados (usada após ações do usuário)
  const refreshData = async () => {
    console.log("🔄 Forçando refresh dos dados...");
    hasLoadedDataRef.current = false;
    await loadData();
  };

  const handleSignOut = async () => {
    // Prevenir múltiplos cliques
    if (isSigningOut) {
      console.log("⚠️ Logout já em progresso");
      return;
    }

    try {
      console.log("🚪 Iniciando logout...");
      setIsSigningOut(true);
      
      // Limpar estados locais primeiro
      setSession(null);
      setAllTransactions([]);
      setBanks([]);
      hasLoadedDataRef.current = false;
      
      // Fazer signOut com timeout de 10s e retry
      const performSignOut = async () => {
        const signOutPromise = supabase.auth.signOut();
        const timeoutPromise = new Promise((_, reject) => 
          setTimeout(() => reject(new Error("Logout timeout")), 10000)
        );

        return await Promise.race([signOutPromise, timeoutPromise]);
      };

      const result = await retryWithBackoff(
        performSignOut,
        2,
        "logout"
      ).catch(err => {
        console.error("⏱️ Logout failed após retries:", err);
        return { error: null }; // Considerar sucesso mesmo com timeout
      }) as any;

      const { error } = result;
      
      if (error) {
        console.error("❌ Erro ao fazer logout:", error);
        toast.error("Erro ao sair: " + error.message);
        setIsSigningOut(false);
        return;
      }
      
      console.log("✅ Logout bem-sucedido");
      toast.success("Até logo!");
      
      // Redirecionar para página de autenticação
      navigate("/auth", { replace: true });
    } catch (error) {
      console.error("💥 Erro inesperado no logout:", error);
      toast.error("Erro ao sair");
      setIsSigningOut(false);
    }
  };

  const handlePayTransaction = (transaction: Transaction) => {
    setSelectedTransaction(transaction);
  };

  const handlePaymentComplete = () => {
    setSelectedTransaction(null);
    refreshData();
  };

  const handleTransactionSaved = () => {
    setIsNewTransactionOpen(false);
    refreshData();
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-background">
        <div className="text-center space-y-4">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto"></div>
          <div className="space-y-2">
            <p className="text-foreground font-medium">Carregando seus dados...</p>
            <p className="text-sm text-muted-foreground">{loadingProgress}</p>
          </div>
          <div className="w-64 h-1 bg-muted rounded-full overflow-hidden mx-auto mt-4">
            <div className="h-full bg-primary animate-pulse" style={{ width: '100%' }}></div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background pb-20 md:pb-8 relative">
      {/* Dollar watermark background */}
      <div 
        className="fixed inset-0 pointer-events-none z-0 opacity-[0.03]"
        style={{
          backgroundImage: `url(${dollarWatermark})`,
          backgroundRepeat: 'repeat',
          backgroundSize: '300px auto',
          backgroundPosition: 'center',
        }}
      />
      <DashboardHeader
        onSignOut={handleSignOut}
        isSigningOut={isSigningOut}
        onOpenPoupaFlex={() => {}}
        onOpenNewTransaction={() => setIsNewTransactionOpen(true)}
        onOpenChat={() => setIsChatOpen(true)}
        onRefresh={refreshData}
      />

      <main className="container mx-auto px-3 md:px-4 py-4 md:py-8 space-y-4 md:space-y-8 bg-background/50 transition-colors duration-300">
        {/* Notificação de Assinatura */}
        <SubscriptionExpiryNotification />
        
        {/* Card de Boas-vindas */}
        <WelcomeCard userName={userName} transactions={allTransactions} />

        <a href="/gestao" className="flex items-center justify-between gap-3 rounded-2xl border border-primary/40 bg-primary/10 p-4 hover:bg-primary/20 transition-colors">
          <div>
            <p className="font-semibold text-foreground">Gestão: Agenda, Clientes, Mensalidades e Estoque</p>
            <p className="text-xs text-muted-foreground">Compromissos, cadastro de clientes, produtos e vendas com baixa automática</p>
          </div>
          <span className="text-primary font-bold text-sm whitespace-nowrap">Abrir →</span>
        </a>
        
        {/* Seletor de Mês */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 bg-card/50 backdrop-blur-sm border border-border rounded-2xl p-4 shadow-xl">
          <div className="flex items-center gap-2 bg-muted/30 p-1.5 rounded-xl border border-border/50">
            <Button
              variant="ghost"
              size="icon"
              onClick={goToPreviousMonth}
              className="h-9 w-9 hover:bg-background/80"
            >
              <ChevronLeft className="h-5 w-5" />
            </Button>
            
            <div className="flex items-center gap-2 min-w-[160px] md:min-w-[200px] justify-center">
              <Calendar className="h-4 w-4 md:h-5 md:w-5 text-primary" />
              <span className="text-sm md:text-base font-bold capitalize tracking-tight">
                {format(selectedMonth, "MMMM yyyy", { locale: ptBR })}
              </span>
            </div>
            
            <Button
              variant="ghost"
              size="icon"
              onClick={goToNextMonth}
              className="h-9 w-9 hover:bg-background/80"
            >
              <ChevronRight className="h-5 w-5" />
            </Button>
          </div>
          
          <div className="flex items-center gap-3">
            {!isCurrentMonth && (
              <Button
                variant="outline"
                size="sm"
                onClick={goToCurrentMonth}
                className="text-xs h-10 px-4 rounded-xl border-border bg-background/50 hover:bg-accent"
              >
                Mês Atual
              </Button>
            )}
          </div>
        </div>
        
        {/* Indicador de quantidade de transações no mês */}
        <div className="text-center text-sm text-muted-foreground">
          {transactions.length === 0 ? (
            <span>Nenhuma transação neste mês</span>
          ) : (
            <span>{transactions.length} {transactions.length === 1 ? 'transação' : 'transações'} em {format(selectedMonth, "MMMM", { locale: ptBR })}</span>
          )}
        </div>
        
        <FinancialSummary transactions={transactions} />
        
        {/* Controle de Vencimentos (inclui atrasadas de qualquer mês) */}
        <DueDateNotifications
          transactions={allTransactions}
          onPayTransaction={handlePayTransaction}
          onRefresh={refreshData}
        />

        
        {/* Evolução do Saldo com Tendência e Previsão */}
        <SaldoEvolutionChart transactions={transactions} />
        
        {/* Gráficos */}
        <Charts transactions={transactions} />
        
        {/* Relatórios - recebe todas as transações para consulta histórica */}
        <Reports transactions={allTransactions} banks={banks} userName={userName} />
        
        {/* Lista de Transações */}
        <TransactionsList
          transactions={transactions}
          allTransactions={allTransactions}
          banks={banks}
          onPayTransaction={handlePayTransaction}
          onRefresh={refreshData}
        />
      </main>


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
      {!isChatOpen && <VoiceTransactionButton onTransactionCreated={refreshData} />}
      <Footer />
    </div>
  );
};

export default Dashboard;