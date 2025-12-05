import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Transaction } from "@/pages/Dashboard";
import { format, startOfMonth, endOfMonth, startOfDay, endOfDay, isWithinInterval } from "date-fns";
import { ptBR } from "date-fns/locale";
import { Calendar, TrendingUp, TrendingDown, Download } from "lucide-react";
import jsPDF from "jspdf";
import flexproLogo from "@/assets/flexpro-logo.png";

interface ReportsProps {
  transactions: Transaction[];
}

// Helper para converter string de data para Date local (evita problemas de fuso horário)
const parseLocalDate = (dateString: string): Date => {
  const [year, month, day] = dateString.split('-').map(Number);
  return new Date(year, month - 1, day);
};

export const Reports = ({ transactions }: ReportsProps) => {
  const now = new Date();
  const monthStart = startOfMonth(now);
  const monthEnd = endOfMonth(now);
  const dayStart = startOfDay(now);
  const dayEnd = endOfDay(now);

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
    img.src = flexproLogo;
    doc.addImage(img, "PNG", pageWidth / 2 - 15, 10, 30, 15);
    
    // Título
    doc.setFontSize(20);
    doc.setTextColor(51, 51, 51);
    doc.text("Relatório Mensal", pageWidth / 2, 35, { align: "center" });
    
    doc.setFontSize(12);
    doc.setTextColor(102, 102, 102);
    doc.text(format(now, "MMMM yyyy", { locale: ptBR }), pageWidth / 2, 45, { align: "center" });
    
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
    
    doc.save(`relatorio-mensal-${format(now, "yyyy-MM")}.pdf`);
  };

  const generateDailyPDF = () => {
    const doc = new jsPDF();
    const pageWidth = doc.internal.pageSize.getWidth();
    
    // Logo
    const img = new Image();
    img.src = flexproLogo;
    doc.addImage(img, "PNG", pageWidth / 2 - 15, 10, 30, 15);
    
    // Título
    doc.setFontSize(20);
    doc.setTextColor(51, 51, 51);
    doc.text("Relatório Diário", pageWidth / 2, 35, { align: "center" });
    
    doc.setFontSize(12);
    doc.setTextColor(102, 102, 102);
    doc.text(format(now, "dd 'de' MMMM 'de' yyyy", { locale: ptBR }), pageWidth / 2, 45, { align: "center" });
    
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
      doc.text("Nenhuma transação registrada para hoje", 20, 115);
    }
    
    doc.save(`relatorio-diario-${format(now, "yyyy-MM-dd")}.pdf`);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {/* Relatório Mensal */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <Calendar className="w-5 h-5" />
              Relatório Mensal - {format(now, "MMMM yyyy", { locale: ptBR })}
            </CardTitle>
            <Button
              variant="outline"
              size="sm"
              onClick={generateMonthlyPDF}
              className="flex items-center gap-2"
            >
              <Download className="w-4 h-4" />
              PDF
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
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
        </CardContent>
      </Card>

      {/* Relatório Diário */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <Calendar className="w-5 h-5" />
              Relatório Diário - {format(now, "dd 'de' MMMM", { locale: ptBR })}
            </CardTitle>
            <Button
              variant="outline"
              size="sm"
              onClick={generateDailyPDF}
              className="flex items-center gap-2"
            >
              <Download className="w-4 h-4" />
              PDF
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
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
              Transações de Hoje ({dailyTransactions.length})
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
                Nenhuma transação registrada para hoje
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
};
