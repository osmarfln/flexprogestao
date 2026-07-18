import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Check, X, RotateCcw, FileText } from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

export interface TransactionData {
  valor: number;
  descricao: string;
  tipo: 'receita' | 'despesa';
  categoria: string;
  data?: string;
  bank_account_id?: string | null;
  metodo_pagamento?: string;
}

interface Props {
  open: boolean;
  transcription: string;
  data: TransactionData;
  onConfirm: (final: TransactionData) => void;
  onCancel: () => void;
  onRetry: () => void;
}

const parseDate = (s?: string) => {
  if (!s) return new Date();
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
};

export const TransactionPreviewDialog = ({ open, transcription, data, onConfirm, onCancel, onRetry }: Props) => {
  const finalData: TransactionData = {
    ...data,
    data: data.data || new Date().toISOString().split('T')[0],
  };

  const rows: [string, string][] = [
    ["Tipo", finalData.tipo === 'receita' ? '💰 Receita' : '💸 Despesa'],
    ["Descrição", finalData.descricao],
    ["Valor", new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(finalData.valor)],
    ["Categoria", finalData.categoria],
    ["Forma de Pagamento", finalData.metodo_pagamento || 'Pix'],
    ["Data", format(parseDate(finalData.data), "dd/MM/yyyy", { locale: ptBR })],
  ];

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onCancel()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Check className="h-5 w-5 text-emerald-500" />
            Posso lançar?
          </DialogTitle>
          <DialogDescription>Revisei tudo automaticamente. Confirme para salvar.</DialogDescription>
        </DialogHeader>

        <div className="bg-muted/50 rounded-lg p-3 flex items-start gap-2">
          <FileText className="h-4 w-4 mt-0.5 text-muted-foreground shrink-0" />
          <div className="min-w-0">
            <p className="text-[10px] font-semibold text-muted-foreground uppercase">Você disse</p>
            <p className="text-sm italic">"{transcription}"</p>
          </div>
        </div>

        <Separator />

        <div className="space-y-2">
          {rows.map(([k, v]) => (
            <div key={k} className="flex justify-between p-2.5 bg-muted/30 rounded-lg">
              <span className="text-sm text-muted-foreground">{k}</span>
              <span className="text-sm font-semibold text-right">{v}</span>
            </div>
          ))}
        </div>

        <div className="flex gap-2 pt-2">
          <Button variant="outline" onClick={onRetry} className="flex-1">
            <RotateCcw className="h-4 w-4 mr-1" /> Regravar
          </Button>
          <Button onClick={() => onConfirm(finalData)} className="flex-1 bg-emerald-600 hover:bg-emerald-700">
            <Check className="h-4 w-4 mr-1" /> Confirmar
          </Button>
        </div>

        <Button variant="ghost" size="sm" onClick={onCancel} className="text-muted-foreground">
          <X className="h-3 w-3 mr-1" /> Cancelar
        </Button>
      </DialogContent>
    </Dialog>
  );
};
