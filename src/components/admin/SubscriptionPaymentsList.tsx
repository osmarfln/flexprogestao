import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { CreditCard, Clock, Calendar } from "lucide-react";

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

interface SubscriptionPaymentsListProps {
  payments: SubscriptionPayment[];
}

export const SubscriptionPaymentsList = ({ payments }: SubscriptionPaymentsListProps) => {
  const parseLocalDate = (dateString: string) => {
    const [year, month, day] = dateString.split('-').map(Number);
    return new Date(year, month - 1, day);
  };

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat("pt-BR", {
      style: "currency",
      currency: "BRL",
    }).format(value);
  };

  const isExpired = (expiresAt: string) => {
    return parseLocalDate(expiresAt) < new Date();
  };

  if (payments.length === 0) {
    return (
      <div className="text-center py-8 text-muted-foreground">
        <CreditCard className="w-12 h-12 mx-auto mb-4 opacity-50" />
        <p>Nenhum pagamento registrado</p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Usuário</TableHead>
            <TableHead>Data/Hora</TableHead>
            <TableHead>Valor</TableHead>
            <TableHead>Método</TableHead>
            <TableHead>Validade</TableHead>
            <TableHead>Status</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {payments.map((payment) => {
            const expired = isExpired(payment.expires_at);
            return (
              <TableRow key={payment.id}>
                <TableCell>
                  <div>
                    <p className="font-medium">{payment.profiles?.full_name || "Sem nome"}</p>
                    <p className="text-xs text-muted-foreground">{payment.profiles?.email}</p>
                  </div>
                </TableCell>
                <TableCell>
                  <div className="flex items-center gap-2">
                    <Calendar className="w-4 h-4 text-muted-foreground" />
                    <div>
                      <p>{format(parseLocalDate(payment.payment_date), "dd/MM/yyyy", { locale: ptBR })}</p>
                      <p className="text-xs text-muted-foreground flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {payment.payment_time}
                      </p>
                    </div>
                  </div>
                </TableCell>
                <TableCell className="font-semibold text-green-600">
                  {formatCurrency(Number(payment.amount))}
                </TableCell>
                <TableCell>
                  <Badge variant="outline" className="uppercase">
                    {payment.payment_method}
                  </Badge>
                </TableCell>
                <TableCell>
                  {format(parseLocalDate(payment.expires_at), "dd/MM/yyyy", { locale: ptBR })}
                </TableCell>
                <TableCell>
                  {expired ? (
                    <Badge variant="destructive">Expirado</Badge>
                  ) : (
                    <Badge variant="default">Ativo</Badge>
                  )}
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
};
