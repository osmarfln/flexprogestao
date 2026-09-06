import { useEffect, useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { ArrowLeft, Users, DollarSign, TrendingUp, Shield, Eye, Trash2, CreditCard, BarChart3, Bell, CheckCircle, XCircle, Download, Paperclip, FileImage, Search, X, Activity, AlertTriangle, CalendarClock, Wallet } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { format, differenceInDays } from "date-fns";
import { ptBR } from "date-fns/locale";
import { Footer } from "@/components/Footer";
import { SubscriptionPaymentModal } from "@/components/admin/SubscriptionPaymentModal";
import { SubscriptionPaymentsChart } from "@/components/admin/SubscriptionPaymentsChart";
import { SubscriptionPaymentsList } from "@/components/admin/SubscriptionPaymentsList";
import { OperationsMonitor } from "@/components/admin/OperationsMonitor";
interface Profile {
  id: string;
  email: string;
  full_name: string | null;
  authorized: boolean;
  created_at: string;
  expires_at?: string | null;
  is_admin?: boolean;
}

interface UserDetails extends Profile {
  totalTransactions: number;
  totalRevenue: number;
  totalExpenses: number;
  lastTransaction: string | null;
}

interface Stats {
  totalUsers: number;
  authorizedUsers: number;
  pendingUsers: number;
  totalTransactions: number;
  totalRevenue: number;
  totalExpenses: number;
}

interface SubscriptionPayment {
  id: string;
  user_id: string;
  amount: number;
  payment_method: string;
  payment_date: string;
  payment_time: string;
  expires_at: string;
  confirmed_at: string | null;
  notes: string | null;
  profiles?: {
    email: string;
    full_name: string | null;
  };
}

interface RenewalRequest {
  id: string;
  user_id: string;
  requested_at: string;
  status: string;
  notes: string | null;
  attachment_path: string | null;
  profiles?: {
    email: string;
    full_name: string | null;
  };
}

const AdminPanel = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [selectedUserDetails, setSelectedUserDetails] = useState<UserDetails | null>(null);
  const [loadingDetails, setLoadingDetails] = useState(false);
  const [subscriptionPayments, setSubscriptionPayments] = useState<SubscriptionPayment[]>([]);
  const [renewalRequests, setRenewalRequests] = useState<RenewalRequest[]>([]);
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [selectedUserForPayment, setSelectedUserForPayment] = useState<{ id: string; email: string; name: string | null } | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [renewalFilter, setRenewalFilter] = useState<string>("pending");
  const [stats, setStats] = useState<Stats>({
    totalUsers: 0,
    authorizedUsers: 0,
    pendingUsers: 0,
    totalTransactions: 0,
    totalRevenue: 0,
    totalExpenses: 0,
  });

  const [pendingRenewalsCount, setPendingRenewalsCount] = useState(0);
  const [activeSubscriptions, setActiveSubscriptions] = useState(0);
  const [rejectReasons, setRejectReasons] = useState<Record<string, string>>({});
  const [approveNotes, setApproveNotes] = useState<Record<string, string>>({});

  useEffect(() => {
    checkAdminAccess();
  }, []);

  useEffect(() => {
    if (isAdmin) loadRenewalRequests();
  }, [renewalFilter]);

  useEffect(() => {
    const loadPendingCount = async () => {
      const { count } = await supabase
        .from("subscription_renewal_requests")
        .select("id", { count: "exact", head: true })
        .eq("status", "pending");
      setPendingRenewalsCount(count || 0);
    };
    if (isAdmin) loadPendingCount();
  }, [isAdmin, renewalRequests]);

  const [currentProfile, setCurrentProfile] = useState<any>(null);

  useEffect(() => {
    const fetchCurrentProfile = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        const { data } = await supabase.from('profiles').select('*').eq('user_id', user.id).maybeSingle();
        setCurrentProfile(data);
      }
    };
    fetchCurrentProfile();
  }, []);

  const businessLogo = useMemo(() => {
    if (currentProfile?.custom_logo_url) {
      return `${currentProfile.custom_logo_url}?v=${new Date(currentProfile.updated_at || Date.now()).getTime()}`;
    }
    return null;
  }, [currentProfile]);

  const checkAdminAccess = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      
      if (!user) {
        navigate("/auth");
        return;
      }

      // Check if user is admin
      const { data: roles } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", user.id)
        .eq("role", "admin")
        .single();

      if (!roles) {
        toast.error("Acesso negado. Apenas administradores podem acessar esta área.");
        navigate("/");
        return;
      }

      setIsAdmin(true);
      await loadData();
      await loadSubscriptionPayments();
      await loadRenewalRequests();
    } catch (error) {
      console.error("Error checking admin access:", error);
      navigate("/");
    } finally {
      setLoading(false);
    }
  };

  const loadData = async () => {
    try {
      // Load all profiles
      const { data: profilesData, error: profilesError } = await supabase
        .from("profiles")
        .select("*")
        .order("created_at", { ascending: false });

      if (profilesError) throw profilesError;

      // Load latest subscription payment for each user
      const { data: paymentsData } = await supabase
        .from("subscription_payments")
        .select("user_id, expires_at")
        .order("expires_at", { ascending: false });

      // Load admin roles
      const { data: adminRolesData } = await supabase
        .from("user_roles")
        .select("user_id")
        .eq("role", "admin");

      const adminUserIds = new Set(adminRolesData?.map(r => r.user_id) || []);

      // Map expiration dates and admin status to profiles
      const profilesWithExpiration = (profilesData || []).map((profile) => {
        const latestPayment = paymentsData?.find(p => p.user_id === profile.id);
        return {
          ...profile,
          expires_at: latestPayment?.expires_at || null,
          is_admin: adminUserIds.has(profile.id),
        };
      });

      setProfiles(profilesWithExpiration);

      // Load all transactions for stats
      const { data: transactionsData, error: transactionsError } = await supabase
        .from("transactions")
        .select("tipo, valor");

      if (transactionsError) throw transactionsError;

      const revenue = transactionsData
        ?.filter((t) => t.tipo === "receita")
        .reduce((acc, t) => acc + Number(t.valor), 0) || 0;

      const expenses = transactionsData
        ?.filter((t) => t.tipo === "despesa")
        .reduce((acc, t) => acc + Number(t.valor), 0) || 0;

      // Active subscriptions (based on latest payment expires_at >= today)
      const nowIso = new Date();
      const latestByUser = new Map<string, string>();
      (paymentsData || []).forEach((p: any) => {
        if (!latestByUser.has(p.user_id)) latestByUser.set(p.user_id, p.expires_at);
      });
      let activeCount = 0;
      latestByUser.forEach((exp) => {
        if (new Date(exp) >= nowIso) activeCount += 1;
      });
      setActiveSubscriptions(activeCount);

      setStats({
        totalUsers: profilesData?.length || 0,
        authorizedUsers: profilesData?.filter((p) => p.authorized).length || 0,
        pendingUsers: profilesData?.filter((p) => !p.authorized).length || 0,
        totalTransactions: transactionsData?.length || 0,
        totalRevenue: revenue,
        totalExpenses: expenses,
      });
    } catch (error) {
      console.error("Error loading data:", error);
      toast.error("Erro ao carregar dados");
    }
  };

  const loadSubscriptionPayments = async () => {
    try {
      const { data: paymentsData, error } = await supabase
        .from("subscription_payments")
        .select("*")
        .order("payment_date", { ascending: false });

      if (error) throw error;

      // Enrich with profile data
      const enrichedPayments = await Promise.all(
        (paymentsData || []).map(async (payment) => {
          const profile = profiles.find(p => p.id === payment.user_id);
          return {
            ...payment,
            profiles: profile ? { email: profile.email, full_name: profile.full_name } : undefined,
          };
        })
      );

      setSubscriptionPayments(enrichedPayments);
    } catch (error) {
      console.error("Error loading subscription payments:", error);
    }
  };

  const loadRenewalRequests = async () => {
    try {
      let query = supabase
        .from("subscription_renewal_requests")
        .select("id, user_id, requested_at, status, notes, attachment_path")
        .order("requested_at", { ascending: false });

      if (renewalFilter !== "all") {
        query = query.eq("status", renewalFilter);
      }

      const { data: requestsData, error } = await query;

      if (error) throw error;

      const enrichedRequests = (requestsData || []).map((request) => {
        const profile = profiles.find(p => p.id === request.user_id);
        return {
          ...request,
          profiles: profile ? { email: profile.email, full_name: profile.full_name } : undefined,
        };
      });

      setRenewalRequests(enrichedRequests);
    } catch (error) {
      console.error("Error loading renewal requests:", error);
    }
  };

  const viewReceipt = async (attachmentPath: string) => {
    try {
      const { data, error } = await supabase.storage
        .from("subscription-receipts")
        .createSignedUrl(attachmentPath, 3600); // 1 hour expiry

      if (error) throw error;
      
      if (data?.signedUrl) {
        window.open(data.signedUrl, "_blank");
      }
    } catch (error) {
      console.error("Error viewing receipt:", error);
      toast.error("Erro ao visualizar comprovante");
    }
  };

  const downloadReceipt = async (attachmentPath: string, userName: string) => {
    try {
      const { data, error } = await supabase.storage
        .from("subscription-receipts")
        .download(attachmentPath);

      if (error) throw error;
      
      if (data) {
        const url = URL.createObjectURL(data);
        const a = document.createElement("a");
        a.href = url;
        const ext = attachmentPath.split('.').pop();
        a.download = `comprovante_${userName.replace(/\s+/g, '_')}_${Date.now()}.${ext}`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
      }
    } catch (error) {
      console.error("Error downloading receipt:", error);
      toast.error("Erro ao baixar comprovante");
    }
  };

  const approveRenewalRequest = async (request: RenewalRequest, adminNote?: string) => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      // Detect plan type from notes
      const isAnnual = request.notes?.toLowerCase().includes("anual");
      const amount = isAnnual ? 119.00 : 11.90;
      const days = isAnnual ? 365 : 30;

      const expiresAt = new Date();
      expiresAt.setDate(expiresAt.getDate() + days);

      // Create subscription payment
      const { error: paymentError } = await supabase
        .from("subscription_payments")
        .insert({
          user_id: request.user_id,
          amount: amount,
          payment_method: "pix",
          expires_at: format(expiresAt, "yyyy-MM-dd"),
          confirmed_by: user.id,
          confirmed_at: new Date().toISOString(),
          notes: `Renovação aprovada (${isAnnual ? 'Anual' : 'Mensal'}) - ${request.profiles?.full_name || request.profiles?.email}`,
        });

      if (paymentError) throw paymentError;

      // Update request status
      const { error: updateError } = await supabase
        .from("subscription_renewal_requests")
        .update({
          status: "approved",
          processed_by: user.id,
          processed_at: new Date().toISOString(),
          admin_notes: adminNote?.trim() || `Aprovada pelo admin em ${new Date().toLocaleString('pt-BR')}`,
        })
        .eq("id", request.id);

      if (updateError) throw updateError;

      // Authorize user
      await supabase
        .from("profiles")
        .update({ authorized: true })
        .eq("user_id", request.user_id);

      toast.success(`Renovação ${isAnnual ? 'Anual' : 'Mensal'} aprovada com sucesso!`);
      setApproveNotes((prev) => {
        const { [request.id]: _, ...rest } = prev;
        return rest;
      });
      await Promise.all([loadData(), loadSubscriptionPayments(), loadRenewalRequests()]);
    } catch (error) {
      console.error("Error approving renewal:", error);
      toast.error("Erro ao aprovar renovação");
    }
  };

  const rejectRenewalRequest = async (requestId: string, reason: string) => {
    try {
      if (!reason || reason.trim().length < 3) {
        toast.error("Informe o motivo da rejeição (mínimo 3 caracteres).");
        return;
      }
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { error } = await supabase
        .from("subscription_renewal_requests")
        .update({
          status: "rejected",
          processed_by: user.id,
          processed_at: new Date().toISOString(),
          admin_notes: reason.trim(),
        })
        .eq("id", requestId);

      if (error) throw error;

      toast.success("Solicitação rejeitada");
      setRejectReasons((prev) => {
        const { [requestId]: _, ...rest } = prev;
        return rest;
      });
      await loadRenewalRequests();
    } catch (error) {
      console.error("Error rejecting renewal:", error);
      toast.error("Erro ao rejeitar solicitação");
    }
  };

  const openPaymentModal = (profile: Profile) => {
    setSelectedUserForPayment({
      id: profile.id,
      email: profile.email,
      name: profile.full_name,
    });
    setPaymentModalOpen(true);
  };

  const handlePaymentSuccess = async () => {
    await Promise.all([loadData(), loadSubscriptionPayments()]);
  };

  const toggleUserAuthorization = async (userId: string, currentStatus: boolean) => {
    try {
      const { error } = await supabase
        .from("profiles")
        .update({ authorized: !currentStatus })
        .eq("user_id", userId);

      if (error) throw error;

      toast.success(
        !currentStatus ? "Assinatura ativada com sucesso!" : "Assinatura desativada"
      );
      await loadData();
    } catch (error) {
      console.error("Error toggling authorization:", error);
      toast.error("Erro ao atualizar autorização");
    }
  };

  const loadUserDetails = async (userId: string) => {
    setLoadingDetails(true);
    try {
      const profile = profiles.find(p => p.id === userId);
      if (!profile) return;

      const { data: transactionsData, error } = await supabase
        .from("transactions")
        .select("tipo, valor, created_at")
        .eq("user_id", userId)
        .order("created_at", { ascending: false });

      if (error) throw error;

      const revenue = transactionsData
        ?.filter((t) => t.tipo === "receita")
        .reduce((acc, t) => acc + Number(t.valor), 0) || 0;

      const expenses = transactionsData
        ?.filter((t) => t.tipo === "despesa")
        .reduce((acc, t) => acc + Number(t.valor), 0) || 0;

      const lastTransaction = transactionsData && transactionsData.length > 0 
        ? transactionsData[0].created_at 
        : null;

      setSelectedUserDetails({
        ...profile,
        totalTransactions: transactionsData?.length || 0,
        totalRevenue: revenue,
        totalExpenses: expenses,
        lastTransaction,
      });
    } catch (error) {
      console.error("Error loading user details:", error);
      toast.error("Erro ao carregar detalhes do usuário");
    } finally {
      setLoadingDetails(false);
    }
  };

  const deleteUser = async (userId: string) => {
    try {
      // Delete user transactions first
      const { error: transError } = await supabase
        .from("transactions")
        .delete()
        .eq("user_id", userId);

      if (transError) throw transError;

      // Delete user banks
      const { error: banksError } = await supabase
        .from("banks")
        .delete()
        .eq("user_id", userId);

      if (banksError) throw banksError;

      // Delete user daily limits
      const { error: limitsError } = await supabase
        .from("daily_limits")
        .delete()
        .eq("user_id", userId);

      if (limitsError) throw limitsError;

      // Delete user profile (this will cascade to user_roles)
      const { error: profileError } = await supabase
        .from("profiles")
        .delete()
        .eq("user_id", userId);

      if (profileError) throw profileError;

      toast.success("Usuário excluído com sucesso!");
      await loadData();
    } catch (error) {
      console.error("Error deleting user:", error);
      toast.error("Erro ao excluir usuário");
    }
  };

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat("pt-BR", {
      style: "currency",
      currency: "BRL",
    }).format(value);
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto"></div>
          <p className="mt-4 text-muted-foreground">Carregando...</p>
        </div>
      </div>
    );
  }

  if (!isAdmin) {
    return null;
  }

  return (
    <div className="min-h-screen bg-background p-4 md:p-8 flex flex-col">
      <div className="max-w-7xl mx-auto space-y-8 flex-1">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Button
              variant="outline"
              size="icon"
              onClick={() => navigate("/")}
            >
              <ArrowLeft className="w-4 h-4" />
            </Button>
            <div>
              <h1 className="text-3xl font-bold flex items-center gap-3">
                {currentProfile?.custom_logo_url ? (
                  <img src={businessLogo} alt="Logo" className="h-10 w-10 object-contain" />
                ) : (
                  <Shield className="w-10 h-10 text-primary" />
                )}
                Painel Administrativo
              </h1>
              <p className="text-muted-foreground">
                Gerencie usuários e visualize estatísticas do sistema
              </p>
            </div>
          </div>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total de Usuários</CardTitle>
              <Users className="w-4 h-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.totalUsers}</div>
              <p className="text-xs text-muted-foreground">
                {stats.authorizedUsers} assinantes, {stats.pendingUsers} pendentes
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Assinaturas Ativas</CardTitle>
              <CheckCircle className="w-4 h-4 text-green-500" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-green-600">{activeSubscriptions}</div>
              <p className="text-xs text-muted-foreground">Usuários com plano vigente</p>
            </CardContent>
          </Card>

          <Card className={pendingRenewalsCount > 0 ? "border-destructive/50" : ""}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Renovações Pendentes</CardTitle>
              <Bell className={`w-4 h-4 ${pendingRenewalsCount > 0 ? "text-destructive animate-pulse" : "text-muted-foreground"}`} />
            </CardHeader>
            <CardContent>
              <div className={`text-2xl font-bold ${pendingRenewalsCount > 0 ? "text-destructive" : ""}`}>
                {pendingRenewalsCount}
              </div>
              <p className="text-xs text-muted-foreground">Aguardando aprovação</p>
            </CardContent>
          </Card>
        </div>

        {/* Tabs for Operations, Users, Subscriptions and Renewals */}
        <Tabs defaultValue="operations" className="space-y-6">
          <TabsList className="grid w-full grid-cols-2 md:grid-cols-4 max-w-2xl">
            <TabsTrigger value="operations" className="flex items-center gap-2 relative">
              <Activity className="w-4 h-4" />
              Operações
              {pendingRenewalsCount > 0 && (
                <span className="absolute -top-1 -right-1 bg-destructive text-destructive-foreground text-xs rounded-full h-5 w-5 flex items-center justify-center animate-pulse">
                  {pendingRenewalsCount}
                </span>
              )}
            </TabsTrigger>
            <TabsTrigger value="users" className="flex items-center gap-2">
              <Users className="w-4 h-4" />
              Usuários
            </TabsTrigger>
            <TabsTrigger value="subscriptions" className="flex items-center gap-2">
              <CreditCard className="w-4 h-4" />
              Assinaturas
            </TabsTrigger>
            <TabsTrigger value="renewals" className="flex items-center gap-2 relative">
              <Bell className="w-4 h-4" />
              Renovações
              {pendingRenewalsCount > 0 && (
                <span className="absolute -top-1 -right-1 bg-destructive text-destructive-foreground text-xs rounded-full h-5 w-5 flex items-center justify-center">
                  {pendingRenewalsCount}
                </span>
              )}
            </TabsTrigger>
          </TabsList>

          <TabsContent value="operations">
            <OperationsMonitor />
          </TabsContent>


          <TabsContent value="users">
            <Card>
              <CardHeader>
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <CardTitle>Gerenciar Usuários</CardTitle>
                  <div className="relative w-full md:w-72">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      placeholder="Buscar por nome ou email..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="pl-9 pr-9"
                    />
                    {searchQuery && (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="absolute right-1 top-1/2 -translate-y-1/2 h-7 w-7"
                        onClick={() => setSearchQuery("")}
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {profiles
                    .filter((profile) => {
                      if (!searchQuery.trim()) return true;
                      const query = searchQuery.toLowerCase().trim();
                      const name = (profile.full_name || "").toLowerCase();
                      const email = profile.email.toLowerCase();
                      return name.includes(query) || email.includes(query);
                    })
                    .map((profile) => (
                    <div
                      key={profile.id}
                      className="flex flex-col md:flex-row md:items-center justify-between p-4 border border-border rounded-lg gap-4"
                    >
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <h3 className="font-semibold">{profile.full_name || "Sem nome"}</h3>
                          {profile.is_admin ? (
                            <Badge variant="secondary">Administrador</Badge>
                          ) : profile.authorized ? (
                            <Badge variant="default">Assinante</Badge>
                          ) : (
                            <Badge variant="destructive">Pendente</Badge>
                          )}
                        </div>
                        <p className="text-sm text-muted-foreground">{profile.email}</p>
                        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground mt-1">
                          <span>Cadastrado em {format(new Date(profile.created_at), "dd/MM/yyyy", { locale: ptBR })}</span>
                          {profile.expires_at && (
                            <>
                              <span>•</span>
                              <span className={new Date(profile.expires_at) < new Date() ? "text-destructive" : "text-green-600"}>
                                {new Date(profile.expires_at) < new Date() 
                                  ? `Expirou em ${format(new Date(profile.expires_at), "dd/MM/yyyy", { locale: ptBR })}`
                                  : `Válido até ${format(new Date(profile.expires_at), "dd/MM/yyyy", { locale: ptBR })}`
                                }
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Button
                          variant="default"
                          size="sm"
                          onClick={() => openPaymentModal(profile)}
                        >
                          <CreditCard className="w-4 h-4 mr-2" />
                          Confirmar Pagamento
                        </Button>
                        <Dialog>
                          <DialogTrigger asChild>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => loadUserDetails(profile.id)}
                            >
                              <Eye className="w-4 h-4 mr-2" />
                              Detalhes
                            </Button>
                          </DialogTrigger>
                          <DialogContent className="max-w-md">
                            <DialogHeader>
                              <DialogTitle>Detalhes do Usuário</DialogTitle>
                              <DialogDescription>
                                Informações completas sobre o usuário
                              </DialogDescription>
                            </DialogHeader>
                            {loadingDetails ? (
                              <div className="flex items-center justify-center py-8">
                                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
                              </div>
                            ) : selectedUserDetails && (
                              <div className="space-y-4">
                                <div>
                                  <label className="text-sm font-medium text-muted-foreground">Nome</label>
                                  <p className="text-base font-semibold">{selectedUserDetails.full_name || "Sem nome"}</p>
                                </div>
                                <div>
                                  <label className="text-sm font-medium text-muted-foreground">Email</label>
                                  <p className="text-base">{selectedUserDetails.email}</p>
                                </div>
                                <div>
                                  <label className="text-sm font-medium text-muted-foreground">Status</label>
                                  <div className="mt-1">
                                    {profiles.find(p => p.id === selectedUserDetails.id)?.is_admin ? (
                                      <Badge variant="secondary">Administrador</Badge>
                                    ) : selectedUserDetails.authorized ? (
                                      <Badge variant="default">Assinante</Badge>
                                    ) : (
                                      <Badge variant="destructive">Pendente</Badge>
                                    )}
                                  </div>
                                </div>
                                <div>
                                  <label className="text-sm font-medium text-muted-foreground">Data de Cadastro</label>
                                  <p className="text-base">
                                    {format(new Date(selectedUserDetails.created_at), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR })}
                                  </p>
                                </div>
                                <div className="border-t pt-4">
                                  <h4 className="font-semibold mb-3">Estatísticas Financeiras</h4>
                                  <div className="space-y-2">
                                    <div className="flex justify-between">
                                      <span className="text-sm text-muted-foreground">Total de Transações</span>
                                      <span className="font-semibold">{selectedUserDetails.totalTransactions}</span>
                                    </div>
                                    <div className="flex justify-between">
                                      <span className="text-sm text-muted-foreground">Receitas</span>
                                      <span className="font-semibold text-green-600">
                                        {formatCurrency(selectedUserDetails.totalRevenue)}
                                      </span>
                                    </div>
                                    <div className="flex justify-between">
                                      <span className="text-sm text-muted-foreground">Despesas</span>
                                      <span className="font-semibold text-red-600">
                                        {formatCurrency(selectedUserDetails.totalExpenses)}
                                      </span>
                                    </div>
                                    <div className="flex justify-between">
                                      <span className="text-sm text-muted-foreground">Última Transação</span>
                                      <span className="font-semibold">
                                        {selectedUserDetails.lastTransaction
                                          ? format(new Date(selectedUserDetails.lastTransaction), "dd/MM/yyyy", { locale: ptBR })
                                          : "Nenhuma"}
                                      </span>
                                    </div>
                                  </div>
                                </div>
                              </div>
                            )}
                          </DialogContent>
                        </Dialog>
                        <div className="flex items-center gap-2">
                          <span className="text-sm text-muted-foreground">
                            {profile.authorized ? "Ativo" : "Bloqueado"}
                          </span>
                          <Switch
                            checked={profile.authorized}
                            onCheckedChange={() =>
                              toggleUserAuthorization(profile.id, profile.authorized)
                            }
                          />
                        </div>
                        <AlertDialog>
                          <AlertDialogTrigger asChild>
                            <Button variant="destructive" size="sm">
                              <Trash2 className="w-4 h-4" />
                            </Button>
                          </AlertDialogTrigger>
                          <AlertDialogContent>
                            <AlertDialogHeader>
                              <AlertDialogTitle>Tem certeza?</AlertDialogTitle>
                              <AlertDialogDescription>
                                Esta ação não pode ser desfeita. Isso irá excluir permanentemente a conta de{" "}
                                <span className="font-semibold">{profile.email}</span> e todos os dados associados 
                                (transações, bancos, limites diários).
                              </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                              <AlertDialogCancel>Cancelar</AlertDialogCancel>
                              <AlertDialogAction
                                onClick={() => deleteUser(profile.id)}
                                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                              >
                                Excluir Usuário
                              </AlertDialogAction>
                            </AlertDialogFooter>
                          </AlertDialogContent>
                        </AlertDialog>
                      </div>
                    </div>
                  ))}
                  {profiles.filter((profile) => {
                    if (!searchQuery.trim()) return true;
                    const query = searchQuery.toLowerCase().trim();
                    const name = (profile.full_name || "").toLowerCase();
                    const email = profile.email.toLowerCase();
                    return name.includes(query) || email.includes(query);
                  }).length === 0 && (
                    <div className="text-center py-8 text-muted-foreground">
                      <Search className="w-12 h-12 mx-auto mb-4 opacity-50" />
                      <p>Nenhum usuário encontrado para "{searchQuery}"</p>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Subscriptions Tab */}
          <TabsContent value="subscriptions" className="space-y-6">
            {(() => {
              const today = new Date();
              today.setHours(0, 0, 0, 0);
              const latestByUser = new Map<string, SubscriptionPayment>();
              subscriptionPayments.forEach((p) => {
                const cur = latestByUser.get(p.user_id);
                if (!cur || new Date(p.expires_at) > new Date(cur.expires_at)) {
                  latestByUser.set(p.user_id, p);
                }
              });
              const latest = Array.from(latestByUser.values());
              const active = latest.filter((p) => new Date(p.expires_at) >= today);
              const expiringSoon = active.filter((p) => differenceInDays(new Date(p.expires_at), today) <= 7);
              const expired = latest.filter((p) => new Date(p.expires_at) < today);
              const now = new Date();
              const revenue30 = subscriptionPayments
                .filter((p) => differenceInDays(now, new Date(p.payment_date)) <= 30)
                .reduce((s, p) => s + Number(p.amount), 0);

              return (
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                  <Card>
                    <CardHeader className="pb-2">
                      <CardTitle className="text-xs font-medium text-muted-foreground flex items-center gap-2">
                        <CheckCircle className="w-3.5 h-3.5 text-green-500" /> Assinaturas ativas
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="text-2xl font-bold text-green-600">{active.length}</div>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardHeader className="pb-2">
                      <CardTitle className="text-xs font-medium text-muted-foreground flex items-center gap-2">
                        <CalendarClock className="w-3.5 h-3.5 text-amber-500" /> Expiram em 7 dias
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="text-2xl font-bold text-amber-600">{expiringSoon.length}</div>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardHeader className="pb-2">
                      <CardTitle className="text-xs font-medium text-muted-foreground flex items-center gap-2">
                        <AlertTriangle className="w-3.5 h-3.5 text-red-500" /> Expiradas
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="text-2xl font-bold text-red-600">{expired.length}</div>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardHeader className="pb-2">
                      <CardTitle className="text-xs font-medium text-muted-foreground flex items-center gap-2">
                        <Wallet className="w-3.5 h-3.5 text-primary" /> Receita (30d)
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="text-lg font-bold">{formatCurrency(revenue30)}</div>
                    </CardContent>
                  </Card>
                </div>
              );
            })()}

            {/* Mensalidades atrasadas */}
            {(() => {
              const today = new Date();
              today.setHours(0, 0, 0, 0);
              const overdue = profiles
                .filter((p) => p.expires_at && new Date(p.expires_at) < today)
                .map((p) => ({ ...p, daysLate: differenceInDays(today, new Date(p.expires_at as string)) }))
                .sort((a, b) => b.daysLate - a.daysLate);

              return (
                <Card className={overdue.length > 0 ? "border-destructive/50 bg-destructive/5" : ""}>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <AlertTriangle className={`w-5 h-5 ${overdue.length > 0 ? "text-destructive animate-pulse" : "text-muted-foreground"}`} />
                      Mensalidades Atrasadas
                      <span className={`ml-auto text-sm font-bold ${overdue.length > 0 ? "text-destructive" : "text-muted-foreground"}`}>
                        {overdue.length}
                      </span>
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    {overdue.length === 0 ? (
                      <p className="text-sm text-muted-foreground">Nenhuma mensalidade em atraso.</p>
                    ) : (
                      <div className="space-y-2">
                        {overdue.map((p) => (
                          <div
                            key={p.id}
                            className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 rounded-xl border border-destructive/40 bg-destructive/10"
                          >
                            <div className="min-w-0">
                              <p className="font-medium truncate">{p.full_name || p.email}</p>
                              <p className="text-xs text-muted-foreground truncate">{p.email}</p>
                            </div>
                            <div className="text-left sm:text-right">
                              <p className="text-xs text-muted-foreground">
                                Venceu em {format(new Date(p.expires_at as string), "dd/MM/yyyy", { locale: ptBR })}
                              </p>
                              <p className="text-sm font-bold text-destructive">
                                {p.daysLate} dia{p.daysLate !== 1 ? "s" : ""} em atraso
                              </p>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })()}

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <BarChart3 className="w-5 h-5" />
                  Estatísticas de Pagamentos
                </CardTitle>
              </CardHeader>
              <CardContent>
                <SubscriptionPaymentsChart payments={subscriptionPayments} />
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Histórico de Pagamentos</CardTitle>
              </CardHeader>
              <CardContent>
                <SubscriptionPaymentsList payments={subscriptionPayments} />
              </CardContent>
            </Card>
          </TabsContent>


          {/* Renewal Requests Tab */}
          <TabsContent value="renewals">
            <Card>
              <CardHeader>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <CardTitle className="flex items-center gap-2">
                    <Bell className="w-5 h-5" />
                    Solicitações de Renovação
                  </CardTitle>
                  <Select value={renewalFilter} onValueChange={setRenewalFilter}>
                    <SelectTrigger className="w-full sm:w-56">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="pending">Pendentes</SelectItem>
                      <SelectItem value="approved">Aprovadas</SelectItem>
                      <SelectItem value="rejected">Rejeitadas</SelectItem>
                      <SelectItem value="all">Todas</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </CardHeader>
              <CardContent>
                {renewalRequests.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    <Bell className="w-12 h-12 mx-auto mb-4 opacity-50" />
                    <p>Nenhuma solicitação encontrada</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {renewalRequests.map((request) => {
                      const bg =
                        request.status === "pending"
                          ? "bg-amber-500/5"
                          : request.status === "approved"
                          ? "bg-green-500/5"
                          : "bg-red-500/5";
                      return (
                      <div
                        key={request.id}
                        className={`flex flex-col md:flex-row md:items-center justify-between p-4 border border-border rounded-lg gap-4 ${bg}`}
                      >
                        <div className="flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h3 className="font-semibold">
                              {request.profiles?.full_name || "Sem nome"}
                            </h3>
                            {request.status === "pending" && <Badge variant="secondary">Pendente</Badge>}
                            {request.status === "approved" && <Badge className="bg-green-600 hover:bg-green-700">Aprovada</Badge>}
                            {request.status === "rejected" && <Badge variant="destructive">Rejeitada</Badge>}
                          </div>
                          <p className="text-sm text-muted-foreground">
                            {request.profiles?.email}
                          </p>
                          <p className="text-xs text-muted-foreground mt-1">
                            Solicitado em: {format(new Date(request.requested_at), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR })}
                          </p>
                          {request.notes && (
                            <p className="text-xs text-muted-foreground mt-1 italic">
                              {request.notes}
                            </p>
                          )}
                          {request.attachment_path && (
                            <div className="flex items-center gap-2 mt-2 flex-wrap">
                              <Badge variant="secondary" className="flex items-center gap-1">
                                <Paperclip className="h-3 w-3" />
                                Comprovante anexado
                              </Badge>
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-7 gap-1"
                                onClick={() => viewReceipt(request.attachment_path!)}
                              >
                                <FileImage className="h-3 w-3" />
                                Ver
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-7 gap-1"
                                onClick={() => downloadReceipt(
                                  request.attachment_path!, 
                                  request.profiles?.full_name || request.profiles?.email || "usuario"
                                )}
                              >
                                <Download className="h-3 w-3" />
                                Baixar
                              </Button>
                            </div>
                          )}
                        </div>
                        {request.status === "pending" && (
                          <div className="flex items-center gap-2">
                            <AlertDialog>
                              <AlertDialogTrigger asChild>
                                <Button size="sm" variant="default" className="gap-2">
                                  <CheckCircle className="w-4 h-4" />
                                  Aprovar
                                </Button>
                              </AlertDialogTrigger>
                              <AlertDialogContent>
                                <AlertDialogHeader>
                                  <AlertDialogTitle>Confirmar aprovação</AlertDialogTitle>
                                  <AlertDialogDescription>
                                    Aprovar a renovação de {request.profiles?.full_name || request.profiles?.email}? Isto autorizará o usuário e criará o registro de pagamento.
                                  </AlertDialogDescription>
                                </AlertDialogHeader>
                                <div className="space-y-2">
                                  <Label htmlFor={`note-${request.id}`}>Observação (opcional)</Label>
                                  <Textarea
                                    id={`note-${request.id}`}
                                    placeholder="Ex.: comprovante conferido, valor OK..."
                                    value={approveNotes[request.id] || ""}
                                    onChange={(e) =>
                                      setApproveNotes((prev) => ({ ...prev, [request.id]: e.target.value }))
                                    }
                                    rows={3}
                                  />
                                </div>
                                <AlertDialogFooter>
                                  <AlertDialogCancel>Cancelar</AlertDialogCancel>
                                  <AlertDialogAction
                                    onClick={() => approveRenewalRequest(request, approveNotes[request.id])}
                                  >
                                    Confirmar aprovação
                                  </AlertDialogAction>
                                </AlertDialogFooter>
                              </AlertDialogContent>
                            </AlertDialog>
                            <AlertDialog>
                              <AlertDialogTrigger asChild>
                                <Button size="sm" variant="destructive" className="gap-2">
                                  <XCircle className="w-4 h-4" />
                                  Rejeitar
                                </Button>
                              </AlertDialogTrigger>
                              <AlertDialogContent>
                                <AlertDialogHeader>
                                  <AlertDialogTitle>Rejeitar Solicitação</AlertDialogTitle>
                                  <AlertDialogDescription>
                                    Informe o motivo da rejeição da solicitação de {request.profiles?.full_name || request.profiles?.email}. Este registro ficará salvo no histórico.
                                  </AlertDialogDescription>
                                </AlertDialogHeader>
                                <div className="space-y-2">
                                  <Label htmlFor={`reason-${request.id}`}>
                                    Motivo <span className="text-destructive">*</span>
                                  </Label>
                                  <Textarea
                                    id={`reason-${request.id}`}
                                    placeholder="Ex.: comprovante ilegível, valor divergente, pagamento não localizado..."
                                    value={rejectReasons[request.id] || ""}
                                    onChange={(e) =>
                                      setRejectReasons((prev) => ({ ...prev, [request.id]: e.target.value }))
                                    }
                                    rows={3}
                                    required
                                  />
                                </div>
                                <AlertDialogFooter>
                                  <AlertDialogCancel>Cancelar</AlertDialogCancel>
                                  <AlertDialogAction
                                    className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                                    onClick={(e) => {
                                      const reason = rejectReasons[request.id] || "";
                                      if (!reason.trim() || reason.trim().length < 3) {
                                        e.preventDefault();
                                        toast.error("Informe o motivo (mínimo 3 caracteres).");
                                        return;
                                      }
                                      rejectRenewalRequest(request.id, reason);
                                    }}
                                  >
                                    Confirmar rejeição
                                  </AlertDialogAction>
                                </AlertDialogFooter>
                              </AlertDialogContent>
                            </AlertDialog>
                          </div>
                        )}
                      </div>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

        </Tabs>
      </div>

      {/* Payment Modal */}
      {selectedUserForPayment && (
        <SubscriptionPaymentModal
          open={paymentModalOpen}
          onClose={() => {
            setPaymentModalOpen(false);
            setSelectedUserForPayment(null);
          }}
          userId={selectedUserForPayment.id}
          userEmail={selectedUserForPayment.email}
          userName={selectedUserForPayment.name}
          onSuccess={handlePaymentSuccess}
        />
      )}

      <Footer />
    </div>
  );
};

export default AdminPanel;
