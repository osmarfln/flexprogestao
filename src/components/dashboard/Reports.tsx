import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Transaction, Bank } from "@/pages/Dashboard";
import { format, startOfMonth, endOfMonth, startOfDay, endOfDay, isWithinInterval, startOfYear, endOfYear } from "date-fns";
import { ptBR } from "date-fns/locale";
import { Calendar, TrendingUp, TrendingDown, Download, ChevronLeft, ChevronRight, Filter, DatabaseBackup, FileSpreadsheet } from "lucide-react";
import jsPDF from "jspdf";
import flexproLogo from "@/assets/flexpro-logo.png";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { supabase } from "@/integrations/supabase/client";

interface ReportsProps {
  transactions: Transaction[];
  banks?: Bank[];
  userName?: string | null;
}

// Helper para converter string de data para Date local (evita problemas de fuso horário)
const parseLocalDate = (dateString: string): Date => {
  const [year, month, day] = dateString.split('-').map(Number);
  return new Date(year, month - 1, day);
};

// Componente BackupTab para gerar backup de Dezembro, Janeiro e Fevereiro
const BackupTab = ({ transactions, banks, userName, formatCurrency }: { transactions: Transaction[]; banks: Bank[]; userName: string | null; formatCurrency: (v: number) => string }) => {
  const [profile, setProfile] = useState<any>(null);
  
  useEffect(() => {
    const fetchProfile = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        const { data } = await supabase.from('profiles').select('custom_logo_url, updated_at').eq('user_id', user.id).maybeSingle();
        setProfile(data);
      }
    };
    fetchProfile();
  }, []);

  const businessLogo = profile?.custom_logo_url 
    ? `${profile.custom_logo_url}?v=${new Date(profile.updated_at || Date.now()).getTime()}` 
    : flexproLogo;
  const now = new Date();
  const currentYear = now.getFullYear();
  const [brazilianBanks, setBrazilianBanks] = useState<Record<string, string>>({});

  useEffect(() => {
    const fetchBrazilianBanks = async () => {
      const { data } = await supabase.from('brazilian_banks').select('id, name, ispb');
      if (data) {
        const map: Record<string, string> = {};
        data.forEach((b: any) => {
          map[b.id] = b.name;
          map[b.ispb] = b.name;
        });
        setBrazilianBanks(map);
      }
    };
    fetchBrazilianBanks();
  }, []);
  
  const backupMonths = [
    { label: `Dezembro ${currentYear - 1}`, month: 11, year: currentYear - 1 },
    { label: `Janeiro ${currentYear}`, month: 0, year: currentYear },
    { label: `Fevereiro ${currentYear}`, month: 1, year: currentYear },
  ];

  const getBankName = (bankId?: string) => {
    if (!bankId) return "—";
    // Check brazilian_banks first (by id or ispb), then user banks
    if (brazilianBanks[bankId]) return brazilianBanks[bankId];
    const bank = banks.find(b => b.id === bankId);
    return bank ? bank.name : bankId;
  };

  const getMonthTransactions = (month: number, year: number) => {
    const mStart = startOfMonth(new Date(year, month, 1));
    const mEnd = endOfMonth(new Date(year, month, 1));
    return transactions.filter((t) => {
      const d = parseLocalDate(t.data_vencimento);
      return d >= mStart && d <= mEnd;
    });
  };

  const formatDateBR = (dateStr?: string) => {
    if (!dateStr) return "—";
    try {
      const d = parseLocalDate(dateStr);
      return format(d, "dd/MM/yyyy");
    } catch { return dateStr; }
  };

  const generateBackupPDF = () => {
    const doc = new jsPDF({ orientation: 'landscape' });
    const pageWidth = doc.internal.pageSize.getWidth();
    
    const img = new Image();
    img.src = profile?.custom_logo_url || flexproLogo;
    doc.addImage(img, "PNG", pageWidth / 2 - 15, 8, 30, 15);
    
    doc.setFontSize(16);
    doc.setTextColor(51, 51, 51);
    doc.text("Backup Detalhado de Lancamentos", pageWidth / 2, 30, { align: "center" });
    
    doc.setFontSize(9);
    doc.setTextColor(102, 102, 102);
    doc.text(`Usuario: ${userName || "Nao identificado"}  |  Gerado em: ${format(now, "dd/MM/yyyy 'as' HH:mm")}`, pageWidth / 2, 37, { align: "center" });
    
    let yPos = 45;

    const addNewPageIfNeeded = () => {
      if (yPos > 185) {
        doc.addPage();
        doc.addImage(img, "PNG", pageWidth / 2 - 15, 8, 30, 15);
        yPos = 30;
      }
    };

    backupMonths.forEach((bm, idx) => {
      const monthTx = getMonthTransactions(bm.month, bm.year);
      const receitas = monthTx.filter(t => t.tipo === "receita").reduce((a, t) => a + Number(t.valor), 0);
      const despesas = monthTx.filter(t => t.tipo === "despesa").reduce((a, t) => a + Number(t.valor), 0);
      const saldo = receitas - despesas;

      addNewPageIfNeeded();

      doc.setFontSize(12);
      doc.setTextColor(51, 51, 51);
      doc.text(bm.label.toUpperCase(), 14, yPos);
      yPos += 6;

      doc.setFontSize(8);
      doc.setTextColor(22, 163, 74);
      doc.text(`Receitas: ${formatCurrency(receitas)}`, 14, yPos);
      doc.setTextColor(220, 38, 38);
      doc.text(`Despesas: ${formatCurrency(despesas)}`, 80, yPos);
      doc.setTextColor(saldo >= 0 ? 22 : 220, saldo >= 0 ? 163 : 38, saldo >= 0 ? 74 : 38);
      doc.text(`Saldo: ${formatCurrency(saldo)}`, 150, yPos);
      yPos += 6;

      if (monthTx.length === 0) {
        doc.setTextColor(150, 150, 150);
        doc.text("Nenhuma transacao neste mes", 14, yPos);
        yPos += 8;
      } else {
        doc.setFontSize(7);
        doc.setTextColor(255, 255, 255);
        doc.setFillColor(60, 60, 60);
        doc.rect(14, yPos - 3, pageWidth - 28, 5, 'F');
        doc.text("Dt.Vencimento", 16, yPos);
        doc.text("Descricao", 46, yPos);
        doc.text("Categoria", 105, yPos);
        doc.text("Tipo", 140, yPos);
        doc.text("Valor", 158, yPos);
        doc.text("Status", 185, yPos);
        doc.text("Forma Pgto", 205, yPos);
        doc.text("Banco", 230, yPos);
        doc.text("Dt.Pagamento", 262, yPos);
        yPos += 5;

        monthTx.forEach((t) => {
          addNewPageIfNeeded();
          
          doc.setFontSize(7);
          doc.setTextColor(60, 60, 60);
          doc.text(formatDateBR(t.data_vencimento), 16, yPos);
          
          const desc = t.descricao.length > 30 ? t.descricao.substring(0, 30) + "..." : t.descricao;
          doc.text(desc, 46, yPos);
          
          const cat = t.categoria.length > 18 ? t.categoria.substring(0, 18) + "..." : t.categoria;
          doc.text(cat, 105, yPos);
          
          doc.setTextColor(t.tipo === "receita" ? 22 : 220, t.tipo === "receita" ? 163 : 38, t.tipo === "receita" ? 74 : 38);
          doc.text(t.tipo === "receita" ? "Receita" : "Despesa", 140, yPos);
          
          const sinal = t.tipo === "receita" ? "+" : "-";
          doc.text(`${sinal}${formatCurrency(Number(t.valor))}`, 158, yPos);
          
          doc.setTextColor(
            t.status === "pago" ? 22 : t.status === "atrasado" ? 220 : 150,
            t.status === "pago" ? 163 : t.status === "atrasado" ? 38 : 150,
            t.status === "pago" ? 74 : t.status === "atrasado" ? 38 : 150
          );
          doc.text(t.status === "pago" ? "Pago" : t.status === "atrasado" ? "Atrasado" : "Pendente", 185, yPos);
          
          doc.setTextColor(60, 60, 60);
          doc.text(t.method || "—", 205, yPos);
          
          const bankName = getBankName(t.bank_account_id);
          const shortBank = bankName.length > 16 ? bankName.substring(0, 16) + "..." : bankName;
          doc.text(shortBank, 230, yPos);
          
          doc.text(t.payment_date ? formatDateBR(t.payment_date) : "—", 262, yPos);
          
          yPos += 5;
        });
        yPos += 3;
      }

      if (idx < backupMonths.length - 1) {
        doc.setDrawColor(200, 200, 200);
        doc.line(14, yPos, pageWidth - 14, yPos);
        yPos += 6;
      }
    });
    
    doc.save(`backup-detalhado-dez-jan-fev-${currentYear}.pdf`);
  };

  const generateBackupCSV = () => {
    const BOM = '\uFEFF';
    const headers = [
      'Usuario', 'Mes Referencia', 'Data Vencimento', 'Data Pagamento', 
      'Descricao', 'Categoria', 'Tipo', 'Valor', 'Status', 
      'Forma Pagamento', 'Banco', 'Agencia', 'Conta'
    ];
    const rows: string[][] = [];

    backupMonths.forEach((bm) => {
      const monthTx = getMonthTransactions(bm.month, bm.year);
      monthTx.forEach((t) => {
        rows.push([
          `"${userName || 'Nao identificado'}"`,
          bm.label,
          formatDateBR(t.data_vencimento),
          t.payment_date ? formatDateBR(t.payment_date) : '',
          `"${t.descricao.replace(/"/g, '""')}"`,
          t.categoria,
          t.tipo === 'receita' ? 'Receita' : 'Despesa',
          Number(t.valor).toFixed(2).replace('.', ','),
          t.status === 'pago' ? 'Pago' : t.status === 'atrasado' ? 'Atrasado' : 'Pendente',
          t.method || '',
          `"${getBankName(t.bank_account_id)}"`,
          t.agency || '',
          t.account_number || '',
        ]);
      });
    });

    const csvContent = BOM + [headers.join(';'), ...rows.map(r => r.join(';'))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `backup-detalhado-dez-jan-fev-${currentYear}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      <div className="text-center space-y-2">
        <DatabaseBackup className="h-10 w-10 text-primary mx-auto" />
        <h3 className="font-semibold text-lg">Backup Detalhado</h3>
        <p className="text-sm text-muted-foreground">
          Backup completo com nome, valor, forma de pagamento, banco e datas
        </p>
        {userName && (
          <p className="text-xs text-muted-foreground">Usuário: <strong>{userName}</strong></p>
        )}
      </div>

      <div className="space-y-3">
        {backupMonths.map((bm) => {
          const monthTx = getMonthTransactions(bm.month, bm.year);
          const receitas = monthTx.filter(t => t.tipo === "receita").reduce((a, t) => a + Number(t.valor), 0);
          const despesas = monthTx.filter(t => t.tipo === "despesa").reduce((a, t) => a + Number(t.valor), 0);
          const saldo = receitas - despesas;
          const pagos = monthTx.filter(t => t.status === "pago").length;

          return (
            <div key={bm.label} className="p-3 border border-border rounded-lg space-y-1">
              <div className="flex items-center justify-between">
                <span className="font-medium text-sm capitalize">{bm.label}</span>
                <Badge variant={monthTx.length > 0 ? "default" : "secondary"}>
                  {monthTx.length} lançamentos
                </Badge>
              </div>
              <div className="flex gap-4 text-xs">
                <span className="text-green-600">Rec: {formatCurrency(receitas)}</span>
                <span className="text-red-600">Desp: {formatCurrency(despesas)}</span>
                <span className={saldo >= 0 ? "text-green-600" : "text-red-600"}>
                  Saldo: {formatCurrency(saldo)}
                </span>
              </div>
              <div className="text-xs text-muted-foreground">
                {pagos} pagos • {monthTx.length - pagos} pendentes/atrasados
              </div>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Button onClick={generateBackupPDF} variant="outline" size="lg">
          <Download className="w-4 h-4 mr-2" />
          Baixar PDF
        </Button>
        <Button onClick={generateBackupCSV} variant="outline" size="lg">
          <FileSpreadsheet className="w-4 h-4 mr-2" />
          Baixar CSV
        </Button>
      </div>
    </div>
  );
};

export const Reports = ({ transactions, banks = [], userName = null }: ReportsProps) => {
  const [profile, setProfile] = useState<any>(null);

  useEffect(() => {
    const fetchProfile = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        const { data } = await supabase.from('profiles').select('custom_logo_url, updated_at').eq('user_id', user.id).maybeSingle();
        setProfile(data);
      }
    };
    fetchProfile();
  }, []);

  const businessLogo = profile?.custom_logo_url 
    ? `${profile.custom_logo_url}?v=${new Date(profile.updated_at || Date.now()).getTime()}` 
    : flexproLogo;

  const now = new Date();
  
  // Estados para navegação de período
  const [reportMonth, setReportMonth] = useState<Date>(now);
  const [reportDay, setReportDay] = useState<Date>(now);
  const [reportYear, setReportYear] = useState<number>(now.getFullYear());
  
  // Período do mês selecionado
  const monthStart = startOfMonth(reportMonth);
  const monthEnd = endOfMonth(reportMonth);
  
  // Período do dia selecionado
  const dayStart = startOfDay(reportDay);
  const dayEnd = endOfDay(reportDay);
  
  // Período do ano selecionado
  const yearStart = startOfYear(new Date(reportYear, 0, 1));
  const yearEnd = endOfYear(new Date(reportYear, 0, 1));

  // Navegação de mês
  const goToPreviousMonth = () => {
    setReportMonth(prev => new Date(prev.getFullYear(), prev.getMonth() - 1, 1));
  };
  
  const goToNextMonth = () => {
    setReportMonth(prev => new Date(prev.getFullYear(), prev.getMonth() + 1, 1));
  };
  
  // Navegação de dia
  const goToPreviousDay = () => {
    setReportDay(prev => new Date(prev.getFullYear(), prev.getMonth(), prev.getDate() - 1));
  };
  
  const goToNextDay = () => {
    setReportDay(prev => new Date(prev.getFullYear(), prev.getMonth(), prev.getDate() + 1));
  };
  
  // Navegação de ano
  const goToPreviousYear = () => {
    setReportYear(prev => prev - 1);
  };
  
  const goToNextYear = () => {
    setReportYear(prev => prev + 1);
  };

  // Relatório Mensal
  const monthlyTransactions = transactions.filter((t) => {
    const transactionDate = parseLocalDate(t.data_vencimento);
    return isWithinInterval(transactionDate, { start: monthStart, end: monthEnd });
  });

  const monthlyReceitas = monthlyTransactions
    .filter((t) => t.tipo === "receita")
    .reduce((acc, t) => acc + Number(t.valor), 0);

  const monthlyDespesas = monthlyTransactions
    .filter((t) => t.tipo === "despesa")
    .reduce((acc, t) => acc + Number(t.valor), 0);

  const monthlySaldo = monthlyReceitas - monthlyDespesas;

  // Relatório Diário
  const dailyTransactions = transactions.filter((t) => {
    const transactionDate = parseLocalDate(t.data_vencimento);
    return isWithinInterval(transactionDate, { start: dayStart, end: dayEnd });
  });

  const dailyReceitas = dailyTransactions
    .filter((t) => t.tipo === "receita")
    .reduce((acc, t) => acc + Number(t.valor), 0);

  const dailyDespesas = dailyTransactions
    .filter((t) => t.tipo === "despesa")
    .reduce((acc, t) => acc + Number(t.valor), 0);

  const dailySaldo = dailyReceitas - dailyDespesas;
  
  // Relatório Anual
  const yearlyTransactions = transactions.filter((t) => {
    const transactionDate = parseLocalDate(t.data_vencimento);
    return isWithinInterval(transactionDate, { start: yearStart, end: yearEnd });
  });

  const yearlyReceitas = yearlyTransactions
    .filter((t) => t.tipo === "receita")
    .reduce((acc, t) => acc + Number(t.valor), 0);

  const yearlyDespesas = yearlyTransactions
    .filter((t) => t.tipo === "despesa")
    .reduce((acc, t) => acc + Number(t.valor), 0);

  const yearlySaldo = yearlyReceitas - yearlyDespesas;

  // Transações pendentes do mês
  const monthlyPending = monthlyTransactions.filter((t) => t.status === "pendente");
  const monthlyOverdue = monthlyTransactions.filter((t) => t.status === "atrasado");
  const monthlyPaid = monthlyTransactions.filter((t) => t.status === "pago");

  // Despesas por categoria no mês
  const categoryExpenses = monthlyTransactions
    .filter((t) => t.tipo === "despesa")
    .reduce((acc, t) => {
      const categoria = t.categoria;
      const valor = Number(t.valor);
      acc[categoria] = (acc[categoria] || 0) + valor;
      return acc;
    }, {} as Record<string, number>);

  const topCategories = Object.entries(categoryExpenses)
    .sort(([, a], [, b]) => b - a)
    .slice(0, 5);
    
  // Despesas por categoria no ano
  const yearlyCategoryExpenses = yearlyTransactions
    .filter((t) => t.tipo === "despesa")
    .reduce((acc, t) => {
      const categoria = t.categoria;
      const valor = Number(t.valor);
      acc[categoria] = (acc[categoria] || 0) + valor;
      return acc;
    }, {} as Record<string, number>);

  const yearlyTopCategories = Object.entries(yearlyCategoryExpenses)
    .sort(([, a], [, b]) => b - a)
    .slice(0, 5);

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat("pt-BR", {
      style: "currency",
      currency: "BRL",
    }).format(value);
  };

  const generateMonthlyPDF = () => {
    const doc = new jsPDF();
    const pageWidth = doc.internal.pageSize.getWidth();
    
    // Logo
    const img = new Image();
    img.src = businessLogo;
    doc.addImage(img, "PNG", pageWidth / 2 - 15, 10, 30, 15);
    
    // Título
    doc.setFontSize(20);
    doc.setTextColor(51, 51, 51);
    doc.text("Relatório Mensal", pageWidth / 2, 35, { align: "center" });
    
    doc.setFontSize(12);
    doc.setTextColor(102, 102, 102);
    doc.text(format(reportMonth, "MMMM yyyy", { locale: ptBR }), pageWidth / 2, 45, { align: "center" });
    
    // Resumo Financeiro
    doc.setFontSize(14);
    doc.setTextColor(51, 51, 51);
    doc.text("Resumo Financeiro", 20, 60);
    
    doc.setFontSize(11);
    
    // Receitas em verde
    doc.setTextColor(22, 163, 74);
    doc.text(`Receitas: ${formatCurrency(monthlyReceitas)}`, 20, 70);
    
    // Despesas em vermelho
    doc.setTextColor(220, 38, 38);
    doc.text(`Despesas: ${formatCurrency(monthlyDespesas)}`, 20, 80);
    
    // Saldo
    doc.setTextColor(monthlySaldo >= 0 ? 22 : 220, monthlySaldo >= 0 ? 163 : 38, monthlySaldo >= 0 ? 74 : 38);
    doc.text(`Saldo: ${formatCurrency(monthlySaldo)}`, 20, 90);
    
    // Status das Transações
    doc.setFontSize(14);
    doc.setTextColor(51, 51, 51);
    doc.text("Status das Transações", 20, 105);
    
    doc.setFontSize(11);
    doc.setTextColor(102, 102, 102);
    doc.text(`Pagas: ${monthlyPaid.length}`, 20, 115);
    doc.text(`Pendentes: ${monthlyPending.length}`, 20, 125);
    doc.text(`Atrasadas: ${monthlyOverdue.length}`, 20, 135);
    
    // Top Categorias
    if (topCategories.length > 0) {
      doc.setFontSize(14);
      doc.setTextColor(51, 51, 51);
      doc.text("Top 5 Categorias de Despesas", 20, 150);
      
      doc.setFontSize(11);
      doc.setTextColor(220, 38, 38);
      let yPos = 160;
      topCategories.forEach(([categoria, valor]) => {
        doc.text(`${categoria}: ${formatCurrency(valor)}`, 20, yPos);
        yPos += 10;
      });
    }
    
    doc.save(`relatorio-mensal-${format(reportMonth, "yyyy-MM")}.pdf`);
  };

  const generateDailyPDF = () => {
    const doc = new jsPDF();
    const pageWidth = doc.internal.pageSize.getWidth();
    
    // Logo
    const img = new Image();
    img.src = businessLogo;
    doc.addImage(img, "PNG", pageWidth / 2 - 15, 10, 30, 15);
    
    // Título
    doc.setFontSize(20);
    doc.setTextColor(51, 51, 51);
    doc.text("Relatório Diário", pageWidth / 2, 35, { align: "center" });
    
    doc.setFontSize(12);
    doc.setTextColor(102, 102, 102);
    doc.text(format(reportDay, "dd 'de' MMMM 'de' yyyy", { locale: ptBR }), pageWidth / 2, 45, { align: "center" });
    
    // Resumo Financeiro
    doc.setFontSize(14);
    doc.setTextColor(51, 51, 51);
    doc.text("Resumo Financeiro", 20, 60);
    
    doc.setFontSize(11);
    
    // Receitas em verde
    doc.setTextColor(22, 163, 74);
    doc.text(`Receitas: ${formatCurrency(dailyReceitas)}`, 20, 70);
    
    // Despesas em vermelho
    doc.setTextColor(220, 38, 38);
    doc.text(`Despesas: ${formatCurrency(dailyDespesas)}`, 20, 80);
    
    // Saldo
    doc.setTextColor(dailySaldo >= 0 ? 22 : 220, dailySaldo >= 0 ? 163 : 38, dailySaldo >= 0 ? 74 : 38);
    doc.text(`Saldo: ${formatCurrency(dailySaldo)}`, 20, 90);
    
    // Transações
    doc.setFontSize(14);
    doc.setTextColor(51, 51, 51);
    doc.text(`Transações (${dailyTransactions.length})`, 20, 105);
    
    if (dailyTransactions.length > 0) {
      doc.setFontSize(10);
      let yPos = 115;
      
      dailyTransactions.forEach((transaction) => {
        if (yPos > 270) {
          doc.addPage();
          // Adicionar logo na nova página
          doc.addImage(img, "PNG", pageWidth / 2 - 15, 10, 30, 15);
          yPos = 35;
        }
        
        const tipo = transaction.tipo === "receita" ? "REC" : "DESP";
        const sinal = transaction.tipo === "receita" ? "+" : "-";
        
        // Cor baseada no tipo
        doc.setTextColor(transaction.tipo === "receita" ? 22 : 220, transaction.tipo === "receita" ? 163 : 38, transaction.tipo === "receita" ? 74 : 38);
        
        const text = `${tipo} | ${transaction.descricao} | ${transaction.categoria} | ${sinal}${formatCurrency(Number(transaction.valor))}`;
        
        doc.text(text, 20, yPos);
        yPos += 10;
      });
    } else {
      doc.setFontSize(11);
      doc.setTextColor(102, 102, 102);
      doc.text("Nenhuma transação registrada para este dia", 20, 115);
    }
    
    doc.save(`relatorio-diario-${format(reportDay, "yyyy-MM-dd")}.pdf`);
  };
  
  const generateYearlyPDF = () => {
    const doc = new jsPDF();
    const pageWidth = doc.internal.pageSize.getWidth();
    
    // Logo
    const img = new Image();
    img.src = businessLogo;
    doc.addImage(img, "PNG", pageWidth / 2 - 15, 10, 30, 15);
    
    // Título
    doc.setFontSize(20);
    doc.setTextColor(51, 51, 51);
    doc.text("Relatório Anual", pageWidth / 2, 35, { align: "center" });
    
    doc.setFontSize(12);
    doc.setTextColor(102, 102, 102);
    doc.text(String(reportYear), pageWidth / 2, 45, { align: "center" });
    
    // Resumo Financeiro
    doc.setFontSize(14);
    doc.setTextColor(51, 51, 51);
    doc.text("Resumo Financeiro Anual", 20, 60);
    
    doc.setFontSize(11);
    
    // Receitas em verde
    doc.setTextColor(22, 163, 74);
    doc.text(`Receitas: ${formatCurrency(yearlyReceitas)}`, 20, 70);
    
    // Despesas em vermelho
    doc.setTextColor(220, 38, 38);
    doc.text(`Despesas: ${formatCurrency(yearlyDespesas)}`, 20, 80);
    
    // Saldo
    doc.setTextColor(yearlySaldo >= 0 ? 22 : 220, yearlySaldo >= 0 ? 163 : 38, yearlySaldo >= 0 ? 74 : 38);
    doc.text(`Saldo: ${formatCurrency(yearlySaldo)}`, 20, 90);
    
    // Total de transações
    doc.setFontSize(14);
    doc.setTextColor(51, 51, 51);
    doc.text("Resumo de Transações", 20, 105);
    
    doc.setFontSize(11);
    doc.setTextColor(102, 102, 102);
    doc.text(`Total de transações: ${yearlyTransactions.length}`, 20, 115);
    doc.text(`Receitas: ${yearlyTransactions.filter(t => t.tipo === "receita").length}`, 20, 125);
    doc.text(`Despesas: ${yearlyTransactions.filter(t => t.tipo === "despesa").length}`, 20, 135);
    
    // Top Categorias do ano
    if (yearlyTopCategories.length > 0) {
      doc.setFontSize(14);
      doc.setTextColor(51, 51, 51);
      doc.text("Top 5 Categorias de Despesas do Ano", 20, 155);
      
      doc.setFontSize(11);
      doc.setTextColor(220, 38, 38);
      let yPos = 165;
      yearlyTopCategories.forEach(([categoria, valor]) => {
        doc.text(`${categoria}: ${formatCurrency(valor)}`, 20, yPos);
        yPos += 10;
      });
    }
    
    doc.save(`relatorio-anual-${reportYear}.pdf`);
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Filter className="w-5 h-5" />
          Relatórios por Período
        </CardTitle>
      </CardHeader>
      <CardContent>
        <Tabs defaultValue="monthly" className="w-full">
          <TabsList className="grid w-full grid-cols-4 mb-4">
            <TabsTrigger value="daily">Diário</TabsTrigger>
            <TabsTrigger value="monthly">Mensal</TabsTrigger>
            <TabsTrigger value="yearly">Anual</TabsTrigger>
            <TabsTrigger value="backup">Backup</TabsTrigger>
          </TabsList>
          
          {/* Relatório Mensal */}
          <TabsContent value="monthly" className="space-y-4">
            {/* Navegação de mês */}
            <div className="flex items-center justify-center gap-2 mb-4">
              <Button variant="outline" size="icon" onClick={goToPreviousMonth}>
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <div className="flex items-center gap-2 min-w-[180px] justify-center">
                <Calendar className="h-4 w-4 text-primary" />
                <span className="font-semibold capitalize">
                  {format(reportMonth, "MMMM yyyy", { locale: ptBR })}
                </span>
              </div>
              <Button variant="outline" size="icon" onClick={goToNextMonth}>
                <ChevronRight className="h-4 w-4" />
              </Button>
              <Button variant="outline" size="sm" onClick={generateMonthlyPDF}>
                <Download className="w-4 h-4 mr-1" />
                PDF
              </Button>
            </div>
            
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <TrendingUp className="w-4 h-4 text-green-500" />
                  Receitas
                </div>
                <p className="text-2xl font-bold text-green-600">
                  {formatCurrency(monthlyReceitas)}
                </p>
              </div>
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <TrendingDown className="w-4 h-4 text-red-500" />
                  Despesas
                </div>
                <p className="text-2xl font-bold text-red-600">
                  {formatCurrency(monthlyDespesas)}
                </p>
              </div>
            </div>

            <div className="pt-4 border-t">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium">Saldo do Mês</span>
                <span
                  className={`text-xl font-bold ${
                    monthlySaldo >= 0 ? "text-green-600" : "text-red-600"
                  }`}
                >
                  {formatCurrency(monthlySaldo)}
                </span>
              </div>
            </div>

            <div className="space-y-3 pt-4 border-t">
              <h4 className="font-semibold text-sm">Status das Transações</h4>
              <div className="grid grid-cols-3 gap-2">
                <div className="text-center p-2 bg-muted rounded-lg">
                  <div className="text-2xl font-bold">{monthlyPaid.length}</div>
                  <div className="text-xs text-muted-foreground">Pagas</div>
                </div>
                <div className="text-center p-2 bg-muted rounded-lg">
                  <div className="text-2xl font-bold">{monthlyPending.length}</div>
                  <div className="text-xs text-muted-foreground">Pendentes</div>
                </div>
                <div className="text-center p-2 bg-muted rounded-lg">
                  <div className="text-2xl font-bold">{monthlyOverdue.length}</div>
                  <div className="text-xs text-muted-foreground">Atrasadas</div>
                </div>
              </div>
            </div>

            {topCategories.length > 0 && (
              <div className="space-y-3 pt-4 border-t">
                <h4 className="font-semibold text-sm">Top 5 Categorias de Despesas</h4>
                <div className="space-y-2">
                  {topCategories.map(([categoria, valor]) => (
                    <div key={categoria} className="flex items-center justify-between text-sm">
                      <span className="text-muted-foreground">{categoria}</span>
                      <span className="font-semibold">{formatCurrency(valor)}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
            
            {monthlyTransactions.length === 0 && (
              <div className="text-center py-8 text-muted-foreground text-sm">
                Nenhuma transação registrada neste mês
              </div>
            )}
          </TabsContent>

          {/* Relatório Diário */}
          <TabsContent value="daily" className="space-y-4">
            {/* Navegação de dia */}
            <div className="flex items-center justify-center gap-2 mb-4">
              <Button variant="outline" size="icon" onClick={goToPreviousDay}>
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <div className="flex items-center gap-2 min-w-[200px] justify-center">
                <Calendar className="h-4 w-4 text-primary" />
                <span className="font-semibold">
                  {format(reportDay, "dd 'de' MMMM 'de' yyyy", { locale: ptBR })}
                </span>
              </div>
              <Button variant="outline" size="icon" onClick={goToNextDay}>
                <ChevronRight className="h-4 w-4" />
              </Button>
              <Button variant="outline" size="sm" onClick={generateDailyPDF}>
                <Download className="w-4 h-4 mr-1" />
                PDF
              </Button>
            </div>
            
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <TrendingUp className="w-4 h-4 text-green-500" />
                  Receitas
                </div>
                <p className="text-2xl font-bold text-green-600">
                  {formatCurrency(dailyReceitas)}
                </p>
              </div>
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <TrendingDown className="w-4 h-4 text-red-500" />
                  Despesas
                </div>
                <p className="text-2xl font-bold text-red-600">
                  {formatCurrency(dailyDespesas)}
                </p>
              </div>
            </div>

            <div className="pt-4 border-t">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium">Saldo do Dia</span>
                <span
                  className={`text-xl font-bold ${
                    dailySaldo >= 0 ? "text-green-600" : "text-red-600"
                  }`}
                >
                  {formatCurrency(dailySaldo)}
                </span>
              </div>
            </div>

            <div className="space-y-3 pt-4 border-t">
              <h4 className="font-semibold text-sm">
                Transações do Dia ({dailyTransactions.length})
              </h4>
              {dailyTransactions.length > 0 ? (
                <div className="space-y-2 max-h-[300px] overflow-y-auto">
                  {dailyTransactions.map((transaction) => (
                    <div
                      key={transaction.id}
                      className="flex items-center justify-between p-3 border border-border rounded-lg"
                    >
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-sm">
                            {transaction.descricao}
                          </span>
                          {transaction.tipo === "receita" ? (
                            <Badge variant="default" className="text-xs">
                              Receita
                            </Badge>
                          ) : (
                            <Badge variant="destructive" className="text-xs">
                              Despesa
                            </Badge>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground mt-1">
                          {transaction.categoria}
                        </p>
                      </div>
                      <div
                        className={`text-sm font-semibold ${
                          transaction.tipo === "receita"
                            ? "text-green-600"
                            : "text-red-600"
                        }`}
                      >
                        {transaction.tipo === "receita" ? "+" : "-"}
                        {formatCurrency(Number(transaction.valor))}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8 text-muted-foreground text-sm">
                  Nenhuma transação registrada para este dia
                </div>
              )}
            </div>
          </TabsContent>
          
          {/* Relatório Anual */}
          <TabsContent value="yearly" className="space-y-4">
            {/* Navegação de ano */}
            <div className="flex items-center justify-center gap-2 mb-4">
              <Button variant="outline" size="icon" onClick={goToPreviousYear}>
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <div className="flex items-center gap-2 min-w-[120px] justify-center">
                <Calendar className="h-4 w-4 text-primary" />
                <span className="font-semibold text-lg">{reportYear}</span>
              </div>
              <Button variant="outline" size="icon" onClick={goToNextYear}>
                <ChevronRight className="h-4 w-4" />
              </Button>
              <Button variant="outline" size="sm" onClick={generateYearlyPDF}>
                <Download className="w-4 h-4 mr-1" />
                PDF
              </Button>
            </div>
            
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <TrendingUp className="w-4 h-4 text-green-500" />
                  Receitas do Ano
                </div>
                <p className="text-2xl font-bold text-green-600">
                  {formatCurrency(yearlyReceitas)}
                </p>
              </div>
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <TrendingDown className="w-4 h-4 text-red-500" />
                  Despesas do Ano
                </div>
                <p className="text-2xl font-bold text-red-600">
                  {formatCurrency(yearlyDespesas)}
                </p>
              </div>
            </div>

            <div className="pt-4 border-t">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium">Saldo do Ano</span>
                <span
                  className={`text-xl font-bold ${
                    yearlySaldo >= 0 ? "text-green-600" : "text-red-600"
                  }`}
                >
                  {formatCurrency(yearlySaldo)}
                </span>
              </div>
            </div>

            <div className="space-y-3 pt-4 border-t">
              <h4 className="font-semibold text-sm">Resumo do Ano</h4>
              <div className="grid grid-cols-3 gap-2">
                <div className="text-center p-2 bg-muted rounded-lg">
                  <div className="text-2xl font-bold">{yearlyTransactions.length}</div>
                  <div className="text-xs text-muted-foreground">Total</div>
                </div>
                <div className="text-center p-2 bg-muted rounded-lg">
                  <div className="text-2xl font-bold text-green-600">
                    {yearlyTransactions.filter(t => t.tipo === "receita").length}
                  </div>
                  <div className="text-xs text-muted-foreground">Receitas</div>
                </div>
                <div className="text-center p-2 bg-muted rounded-lg">
                  <div className="text-2xl font-bold text-red-600">
                    {yearlyTransactions.filter(t => t.tipo === "despesa").length}
                  </div>
                  <div className="text-xs text-muted-foreground">Despesas</div>
                </div>
              </div>
            </div>

            {yearlyTopCategories.length > 0 && (
              <div className="space-y-3 pt-4 border-t">
                <h4 className="font-semibold text-sm">Top 5 Categorias de Despesas do Ano</h4>
                <div className="space-y-2">
                  {yearlyTopCategories.map(([categoria, valor]) => (
                    <div key={categoria} className="flex items-center justify-between text-sm">
                      <span className="text-muted-foreground">{categoria}</span>
                      <span className="font-semibold">{formatCurrency(valor)}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
            
            {yearlyTransactions.length === 0 && (
              <div className="text-center py-8 text-muted-foreground text-sm">
                Nenhuma transação registrada neste ano
              </div>
            )}
          </TabsContent>

          {/* Aba Backup - Dezembro, Janeiro e Fevereiro */}
          <TabsContent value="backup" className="space-y-4">
            <BackupTab transactions={transactions} banks={banks} userName={userName} formatCurrency={formatCurrency} />
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
};