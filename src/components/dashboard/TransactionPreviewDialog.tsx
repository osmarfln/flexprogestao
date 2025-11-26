import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Check, X, RotateCcw, DollarSign, Tag, FolderOpen, FileText, Building2 } from "lucide-react";
import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";

interface TransactionData {
  valor: number;
  descricao: string;
  tipo: 'receita' | 'despesa';
  categoria: string;
  bank_account_id?: string | null;
}

interface TransactionPreviewDialogProps {
  open: boolean;
  transcription: string;
  data: TransactionData;
  onConfirm: () => void;
  onCancel: () => void;
  onRetry: () => void;
}

export const TransactionPreviewDialog = ({
  open,
  transcription,
  data,
  onConfirm,
  onCancel,
  onRetry,
}: TransactionPreviewDialogProps) => {
  const [bankName, setBankName] = useState<string | null>(null);

  useEffect(() => {
    const fetchBankName = async () => {
      if (data.bank_account_id) {
        const { data: bank } = await supabase
          .from('brazilian_banks')
          .select('name')
          .eq('ispb', data.bank_account_id)
          .single();
        
        if (bank) {
          setBankName(bank.name);
        }
      } else {
        setBankName(null);
      }
    };

    fetchBankName();
  }, [data.bank_account_id]);

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL',
    }).format(value);
  };

  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && onCancel()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Check className="h-5 w-5 text-green-500" />
            Confirmar Transação
          </DialogTitle>
          <DialogDescription>
            Verifique se os dados estão corretos antes de salvar
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          {/* Transcrição do que foi dito */}
          <div className="bg-muted/50 rounded-lg p-4 space-y-2">
            <div className="flex items-start gap-2">
              <FileText className="h-4 w-4 mt-0.5 text-muted-foreground" />
              <div className="flex-1 space-y-1">
                <p className="text-xs font-medium text-muted-foreground">Você disse:</p>
                <p className="text-sm italic">&quot;{transcription}&quot;</p>
              </div>
            </div>
          </div>

          <Separator />

          {/* Dados extraídos */}
          <div className="space-y-3">
            <p className="text-sm font-medium">Dados da transação:</p>
            
            {/* Valor */}
            <div className="flex items-center justify-between p-3 bg-muted/30 rounded-lg">
              <div className="flex items-center gap-2">
                <DollarSign className="h-4 w-4 text-muted-foreground" />
                <span className="text-sm text-muted-foreground">Valor</span>
              </div>
              <span className="font-semibold text-lg">{formatCurrency(data.valor)}</span>
            </div>

            {/* Tipo */}
            <div className="flex items-center justify-between p-3 bg-muted/30 rounded-lg">
              <div className="flex items-center gap-2">
                <Tag className="h-4 w-4 text-muted-foreground" />
                <span className="text-sm text-muted-foreground">Tipo</span>
              </div>
              <Badge variant={data.tipo === 'receita' ? 'default' : 'secondary'}>
                {data.tipo === 'receita' ? '💰 Receita' : '💸 Despesa'}
              </Badge>
            </div>

            {/* Categoria */}
            <div className="flex items-center justify-between p-3 bg-muted/30 rounded-lg">
              <div className="flex items-center gap-2">
                <FolderOpen className="h-4 w-4 text-muted-foreground" />
                <span className="text-sm text-muted-foreground">Categoria</span>
              </div>
              <span className="font-medium">{data.categoria}</span>
            </div>

            {/* Descrição */}
            <div className="flex items-center justify-between p-3 bg-muted/30 rounded-lg">
              <div className="flex items-center gap-2">
                <FileText className="h-4 w-4 text-muted-foreground" />
                <span className="text-sm text-muted-foreground">Descrição</span>
              </div>
              <span className="font-medium text-right max-w-[180px] truncate">{data.descricao}</span>
            </div>

            {/* Banco */}
            {data.bank_account_id && bankName && (
              <div className="flex items-center justify-between p-3 bg-muted/30 rounded-lg">
                <div className="flex items-center gap-2">
                  <Building2 className="h-4 w-4 text-muted-foreground" />
                  <span className="text-sm text-muted-foreground">Banco</span>
                </div>
                <span className="font-medium text-right max-w-[180px] truncate">{bankName}</span>
              </div>
            )}
          </div>
        </div>

        {/* Botões de ação */}
        <div className="flex flex-col gap-2">
          <Button
            onClick={onConfirm}
            className="w-full"
            size="lg"
          >
            <Check className="h-4 w-4 mr-2" />
            Confirmar e Salvar
          </Button>
          
          <div className="grid grid-cols-2 gap-2">
            <Button
              onClick={onRetry}
              variant="outline"
              size="lg"
            >
              <RotateCcw className="h-4 w-4 mr-2" />
              Regravar
            </Button>
            
            <Button
              onClick={onCancel}
              variant="outline"
              size="lg"
            >
              <X className="h-4 w-4 mr-2" />
              Cancelar
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};
