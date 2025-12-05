import { Bell, AlertTriangle, Calendar } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { format, differenceInDays } from "date-fns";
import { ptBR } from "date-fns/locale";

interface Transaction {
  id: string;
  descricao: string;
  valor: number;
  data_vencimento: string;
  status: string;
  categoria: string;
}

interface DueDateNotificationsProps {
  transactions: Transaction[];
  onPayTransaction: (transaction: Transaction) => void;
}

// Helper para converter string de data para Date local (evita problemas de fuso horário)
const parseLocalDate = (dateString: string): Date => {
  const [year, month, day] = dateString.split('-').map(Number);
  return new Date(year, month - 1, day);
};

const DueDateNotifications = ({ transactions, onPayTransaction }: DueDateNotificationsProps) => {
  const today = new Date();
  
  // Filtrar transações pendentes que vencem nos próximos 7 dias
  const upcomingTransactions = transactions
    .filter(t => t.status === 'pendente')
    .map(t => ({
      ...t,
      daysUntilDue: differenceInDays(parseLocalDate(t.data_vencimento), today)
    }))
    .filter(t => t.daysUntilDue >= 0 && t.daysUntilDue <= 7)
    .sort((a, b) => a.daysUntilDue - b.daysUntilDue);

  if (upcomingTransactions.length === 0) {
    return null;
  }

  const getUrgencyColor = (days: number) => {
    if (days === 0) return "destructive";
    if (days <= 2) return "default";
    return "secondary";
  };

  const getUrgencyLabel = (days: number) => {
    if (days === 0) return "Vence hoje!";
    if (days === 1) return "Vence amanhã";
    return `Vence em ${days} dias`;
  };

  return (
    <Card className="border-warning/50 bg-warning/5">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-warning">
          <AlertTriangle className="h-5 w-5" />
          Transações Próximas do Vencimento
          <Badge variant="secondary" className="ml-auto">
            {upcomingTransactions.length}
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-3">
          {upcomingTransactions.map((transaction) => (
            <div
              key={transaction.id}
              className="flex items-center justify-between p-3 rounded-lg border bg-background/50"
            >
              <div className="flex items-center gap-3 flex-1">
                <Bell className="h-4 w-4 text-muted-foreground" />
                <div className="flex-1">
                  <p className="font-medium">{transaction.descricao}</p>
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Calendar className="h-3 w-3" />
                    {format(parseLocalDate(transaction.data_vencimento), "dd 'de' MMMM", { locale: ptBR })}
                  </div>
                </div>
                <div className="text-right">
                  <p className="font-semibold">
                    R$ {transaction.valor.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                  </p>
                  <Badge variant={getUrgencyColor(transaction.daysUntilDue)} className="text-xs">
                    {getUrgencyLabel(transaction.daysUntilDue)}
                  </Badge>
                </div>
              </div>
              <Button
                size="sm"
                onClick={() => onPayTransaction(transaction)}
                className="ml-3"
              >
                Pagar
              </Button>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
};

export default DueDateNotifications;
