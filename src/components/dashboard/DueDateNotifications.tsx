import { useMemo, useState } from "react";
import { Bell, AlertTriangle, Calendar, Pencil, CalendarClock, Clock, Trash2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { format, differenceInDays } from "date-fns";
import { ptBR } from "date-fns/locale";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface Transaction {
  id: string;
  descricao: string;
  valor: number;
  data_vencimento: string;
  status: string;
  categoria: string;
  tipo?: string;
}

interface DueDateNotificationsProps {
  transactions: Transaction[];
  onPayTransaction: (transaction: Transaction) => void;
  onRefresh?: () => void;
}

// Helper para converter string de data para Date local (evita problemas de fuso horário)
const parseLocalDate = (dateString: string): Date => {
  const [year, month, day] = dateString.split('-').map(Number);
  return new Date(year, month - 1, day);
};

const DueDateNotifications = ({ transactions, onPayTransaction, onRefresh }: DueDateNotificationsProps) => {
  const [editing, setEditing] = useState<Transaction | null>(null);
  const [editDate, setEditDate] = useState("");
  const [editValor, setEditValor] = useState("");
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const deleteTransaction = async (id: string) => {
    const { error } = await supabase.from("transactions").delete().eq("id", id);
    setDeletingId(null);
    if (error) {
      toast.error("Não foi possível excluir o lançamento");
      return;
    }
    toast.success("Lançamento excluído");
    onRefresh?.();
  };

  const today = useMemo(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  }, []);

  const isOpen = (t: Transaction) => t.status === "pendente" || t.status === "atrasado";

  const withDays = (list: Transaction[]) =>
    list
      .map((t) => ({ ...t, daysUntilDue: differenceInDays(parseLocalDate(t.data_vencimento), today) }))
      .sort((a, b) => a.daysUntilDue - b.daysUntilDue);

  const proximas = withDays(
    transactions.filter((t) => {
      const d = differenceInDays(parseLocalDate(t.data_vencimento), today);
      return isOpen(t) && d >= 0 && d <= 7;
    })
  );
  const pendentes = withDays(transactions.filter((t) => t.status === "pendente"));
  const atrasadas = withDays(
    transactions.filter((t) => isOpen(t) && parseLocalDate(t.data_vencimento) < today)
  );

  const openEdit = (t: Transaction) => {
    setEditing(t);
    setEditDate(t.data_vencimento);
    setEditValor(String(t.valor));
  };

  const saveEdit = async () => {
    if (!editing) return;
    const valor = parseFloat(editValor.replace(",", "."));
    if (!editDate || isNaN(valor)) {
      toast.error("Informe data e valor válidos");
      return;
    }
    setSaving(true);
    const novaData = parseLocalDate(editDate);
    const { error } = await supabase
      .from("transactions")
      .update({
        data_vencimento: editDate,
        valor,
        status:
          editing.status === "pago" || editing.status === "recebido"
            ? editing.status
            : novaData < today && editing.tipo !== "receita"
            ? "atrasado"
            : "pendente",
      })
      .eq("id", editing.id);
    setSaving(false);
    if (error) {
      toast.error("Não foi possível salvar as alterações");
      return;
    }
    toast.success("Lançamento atualizado");
    setEditing(null);
    onRefresh?.();
  };

  const isEmpty = proximas.length === 0 && pendentes.length === 0 && atrasadas.length === 0;

  const getUrgencyLabel = (days: number) => {
    if (days < 0) return `Atrasada há ${Math.abs(days)} dia${Math.abs(days) > 1 ? "s" : ""}`;
    if (days === 0) return "Vence hoje!";
    if (days === 1) return "Vence amanhã";
    return `Vence em ${days} dias`;
  };

  const renderList = (list: (Transaction & { daysUntilDue: number })[], late = false) => (
    <div className="space-y-2">
      {list.length === 0 && (
        <p className="text-sm text-muted-foreground py-6 text-center">Nenhum lançamento nesta aba.</p>
      )}
      {list.map((transaction) => (
        <div
          key={transaction.id}
          onClick={() => openEdit(transaction)}
          className={`group flex items-center justify-between gap-3 p-3 rounded-2xl border cursor-pointer transition-all hover:-translate-y-0.5 ${
            late || transaction.daysUntilDue < 0
              ? "border-destructive/50 bg-destructive/10 hover:bg-destructive/15"
              : "border-border/60 bg-background/40 hover:bg-muted/40"
          }`}
        >
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <Bell className={`h-4 w-4 shrink-0 ${late || transaction.daysUntilDue < 0 ? "text-destructive animate-pulse" : "text-muted-foreground"}`} />
            <div className="min-w-0 flex-1">
              <p className="font-medium text-xs sm:text-sm break-words leading-tight flex flex-wrap items-center gap-1">
                {transaction.descricao}
                <Pencil className="h-3 w-3 opacity-0 group-hover:opacity-70 transition-opacity shrink-0" />
              </p>
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <Calendar className="h-3 w-3" />
                {format(parseLocalDate(transaction.data_vencimento), "dd 'de' MMMM", { locale: ptBR })}
              </div>
            </div>
            <div className="text-right shrink-0">
              <p className="font-semibold tabular-nums">
                R$ {Number(transaction.valor).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
              </p>
              <Badge
                variant={transaction.daysUntilDue < 0 || transaction.daysUntilDue === 0 ? "destructive" : "secondary"}
                className="text-[10px]"
              >
                {getUrgencyLabel(transaction.daysUntilDue)}
              </Badge>
            </div>
          </div>
          <div className="flex flex-col sm:flex-row items-end sm:items-center gap-1.5 shrink-0">
            <Button
              size="sm"
              className="rounded-xl"
              onClick={(e) => {
                e.stopPropagation();
                onPayTransaction(transaction);
              }}
            >
              {transaction.tipo === "receita" ? "Receber" : "Pagar"}
            </Button>
            <Button
              size="sm"
              variant={deletingId === transaction.id ? "destructive" : "ghost"}
              className={`rounded-xl h-8 ${deletingId === transaction.id ? "px-2 text-[10px]" : "w-8 p-0 text-muted-foreground hover:text-destructive"}`}
              onClick={(e) => {
                e.stopPropagation();
                if (deletingId === transaction.id) {
                  deleteTransaction(transaction.id);
                } else {
                  setDeletingId(transaction.id);
                  setTimeout(() => setDeletingId((cur) => (cur === transaction.id ? null : cur)), 3000);
                }
              }}
            >
              {deletingId === transaction.id ? "Excluir?" : <Trash2 className="h-4 w-4" />}
            </Button>
          </div>
        </div>
      ))}
    </div>
  );

  return (
    <>
      <Card className={`rounded-3xl overflow-hidden ${atrasadas.length > 0 ? "border-destructive/50 bg-destructive/5" : "border-warning/40 bg-muted/10"}`}>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <AlertTriangle className={`h-5 w-5 ${atrasadas.length > 0 ? "text-destructive animate-pulse" : "text-amber-400"}`} />
            Controle de Vencimentos
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Tabs defaultValue={atrasadas.length > 0 ? "atrasadas" : "proximas"}>
            <TabsList className="grid grid-cols-3 w-full rounded-2xl">
              <TabsTrigger value="proximas" className="gap-1.5 text-xs">
                <CalendarClock className="h-3.5 w-3.5 text-emerald-400" />
                A vencer
                <span className="ml-1 rounded-full bg-emerald-500/20 text-emerald-400 px-1.5 text-[10px] font-bold">{proximas.length}</span>
              </TabsTrigger>
              <TabsTrigger value="pendentes" className="gap-1.5 text-xs">
                <Clock className="h-3.5 w-3.5 text-destructive" />
                Pendentes
                <span className="ml-1 rounded-full bg-destructive/20 text-destructive px-1.5 text-[10px] font-bold">{pendentes.length}</span>
              </TabsTrigger>
              <TabsTrigger value="atrasadas" className="gap-1.5 text-xs">
                <AlertTriangle className="h-3.5 w-3.5 text-destructive" />
                Fora do prazo
                <span className="ml-1 rounded-full bg-destructive/20 text-destructive px-1.5 text-[10px] font-bold">{atrasadas.length}</span>
              </TabsTrigger>
            </TabsList>
            <TabsContent value="proximas" className="mt-4">{renderList(proximas)}</TabsContent>
            <TabsContent value="pendentes" className="mt-4">{renderList(pendentes)}</TabsContent>
            <TabsContent value="atrasadas" className="mt-4">{renderList(atrasadas, true)}</TabsContent>
          </Tabs>
        </CardContent>
      </Card>

      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="max-w-sm rounded-3xl">
          <DialogHeader>
            <DialogTitle>Editar lançamento</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">{editing?.descricao}</p>
            <div className="space-y-2">
              <Label htmlFor="edit-data">Data de vencimento</Label>
              <Input id="edit-data" type="date" value={editDate} onChange={(e) => setEditDate(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-valor">Valor (R$)</Label>
              <Input id="edit-valor" type="number" step="0.01" value={editValor} onChange={(e) => setEditValor(e.target.value)} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" className="rounded-xl" onClick={() => setEditing(null)}>Cancelar</Button>
            <Button className="rounded-xl" onClick={saveEdit} disabled={saving}>
              {saving ? "Salvando..." : "Salvar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
};

export default DueDateNotifications;
