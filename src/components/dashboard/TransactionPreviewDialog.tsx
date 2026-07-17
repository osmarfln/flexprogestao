import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { Check, X, RotateCcw, ChevronLeft, ChevronRight, FileText, CalendarIcon } from "lucide-react";
import { useState, useEffect } from "react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { INCOME_CATEGORIES, EXPENSE_CATEGORIES } from "@/constants/categories";
import { cn } from "@/lib/utils";

export interface TransactionData {
  valor: number;
  descricao: string;
  tipo: 'receita' | 'despesa';
  categoria: string;
  data?: string; // yyyy-mm-dd
  bank_account_id?: string | null;
}

interface Props {
  open: boolean;
  transcription: string;
  data: TransactionData;
  onConfirm: (final: TransactionData) => void;
  onCancel: () => void;
  onRetry: () => void;
}

const STEPS = ["Tipo", "Valor", "Categoria", "Data", "Revisar"] as const;

export const TransactionPreviewDialog = ({ open, transcription, data, onConfirm, onCancel, onRetry }: Props) => {
  const [step, setStep] = useState(0);
  const [form, setForm] = useState<TransactionData>(data);

  useEffect(() => {
    if (open) {
      setForm({
        ...data,
        data: data.data || new Date().toISOString().split('T')[0],
      });
      setStep(0);
    }
  }, [open, data]);

  const categories = form.tipo === 'receita' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

  const canNext = () => {
    if (step === 1) return form.valor > 0;
    if (step === 2) return !!form.categoria;
    if (step === 3) return !!form.data;
    return true;
  };

  const next = () => {
    if (step < STEPS.length - 1) setStep(step + 1);
    else onConfirm(form);
  };
  const prev = () => step > 0 && setStep(step - 1);

  const parseDate = (s?: string) => {
    if (!s) return new Date();
    const [y, m, d] = s.split('-').map(Number);
    return new Date(y, m - 1, d);
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onCancel()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Check className="h-5 w-5 text-emerald-500" />
            Confirmar Lançamento
          </DialogTitle>
          <DialogDescription>Passo {step + 1} de {STEPS.length}: {STEPS[step]}</DialogDescription>
        </DialogHeader>

        {/* Progresso */}
        <div className="flex gap-1.5">
          {STEPS.map((_, i) => (
            <div key={i} className={cn("h-1.5 flex-1 rounded-full transition-all", i <= step ? "bg-primary" : "bg-muted")} />
          ))}
        </div>

        {/* Transcrição */}
        <div className="bg-muted/50 rounded-lg p-3 flex items-start gap-2">
          <FileText className="h-4 w-4 mt-0.5 text-muted-foreground shrink-0" />
          <div className="min-w-0">
            <p className="text-[10px] font-semibold text-muted-foreground uppercase">Você disse</p>
            <p className="text-sm italic truncate">"{transcription}"</p>
          </div>
        </div>

        <Separator />

        <div className="min-h-[180px]">
          {/* Passo 0 - Tipo */}
          {step === 0 && (
            <div className="space-y-3">
              <Label>Este lançamento é uma:</Label>
              <div className="grid grid-cols-2 gap-3">
                <button
                  onClick={() => setForm({ ...form, tipo: 'receita', categoria: '' })}
                  className={cn(
                    "p-4 rounded-xl border-2 text-left transition-all hover:scale-[1.02]",
                    form.tipo === 'receita' ? "border-emerald-500 bg-emerald-500/10" : "border-border"
                  )}
                >
                  <div className="text-2xl mb-1">💰</div>
                  <p className="font-semibold">Receita</p>
                  <p className="text-xs text-muted-foreground">Entrada de dinheiro</p>
                </button>
                <button
                  onClick={() => setForm({ ...form, tipo: 'despesa', categoria: '' })}
                  className={cn(
                    "p-4 rounded-xl border-2 text-left transition-all hover:scale-[1.02]",
                    form.tipo === 'despesa' ? "border-red-500 bg-red-500/10" : "border-border"
                  )}
                >
                  <div className="text-2xl mb-1">💸</div>
                  <p className="font-semibold">Despesa</p>
                  <p className="text-xs text-muted-foreground">Saída de dinheiro</p>
                </button>
              </div>
              <div>
                <Label className="text-xs">Descrição</Label>
                <Input value={form.descricao} onChange={(e) => setForm({ ...form, descricao: e.target.value })} className="mt-1" />
              </div>
            </div>
          )}

          {/* Passo 1 - Valor */}
          {step === 1 && (
            <div className="space-y-3">
              <Label>Qual o valor?</Label>
              <Input
                type="number"
                step="0.01"
                value={form.valor}
                onChange={(e) => setForm({ ...form, valor: parseFloat(e.target.value) || 0 })}
                className="text-3xl h-16 font-bold text-center"
                autoFocus
              />
              <p className="text-center text-sm text-muted-foreground">
                {form.valor > 0 && new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(form.valor)}
              </p>
            </div>
          )}

          {/* Passo 2 - Categoria */}
          {step === 2 && (
            <div className="space-y-3">
              <Label>Categoria</Label>
              <Select value={form.categoria} onValueChange={(v) => setForm({ ...form, categoria: v })}>
                <SelectTrigger className="h-12"><SelectValue placeholder="Selecione..." /></SelectTrigger>
                <SelectContent>
                  {categories.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                </SelectContent>
              </Select>
              <div className="flex flex-wrap gap-1.5 pt-2">
                {categories.slice(0, 8).map(c => (
                  <Badge
                    key={c}
                    variant={form.categoria === c ? "default" : "outline"}
                    className="cursor-pointer"
                    onClick={() => setForm({ ...form, categoria: c })}
                  >
                    {c}
                  </Badge>
                ))}
              </div>
            </div>
          )}

          {/* Passo 3 - Data */}
          {step === 3 && (
            <div className="space-y-3">
              <Label>{form.tipo === 'despesa' ? 'Data de vencimento' : 'Data da transação'}</Label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="outline" className="w-full h-12 justify-start">
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {form.data ? format(parseDate(form.data), "dd 'de' MMMM 'de' yyyy", { locale: ptBR }) : "Selecionar"}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0">
                  <Calendar
                    mode="single"
                    selected={parseDate(form.data)}
                    onSelect={(d) => d && setForm({ ...form, data: format(d, 'yyyy-MM-dd') })}
                    locale={ptBR}
                  />
                </PopoverContent>
              </Popover>
              <div className="flex gap-2">
                <Button size="sm" variant="secondary" onClick={() => setForm({ ...form, data: new Date().toISOString().split('T')[0] })}>Hoje</Button>
                <Button size="sm" variant="secondary" onClick={() => { const d = new Date(); d.setDate(d.getDate() - 1); setForm({ ...form, data: d.toISOString().split('T')[0] }); }}>Ontem</Button>
              </div>
            </div>
          )}

          {/* Passo 4 - Revisar */}
          {step === 4 && (
            <div className="space-y-2">
              <p className="text-sm font-medium mb-2">Confirme os dados:</p>
              {[
                ["Tipo", form.tipo === 'receita' ? '💰 Receita' : '💸 Despesa'],
                ["Descrição", form.descricao],
                ["Valor", new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(form.valor)],
                ["Categoria", form.categoria],
                ["Data", form.data ? format(parseDate(form.data), "dd/MM/yyyy", { locale: ptBR }) : "—"],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between p-2.5 bg-muted/30 rounded-lg">
                  <span className="text-sm text-muted-foreground">{k}</span>
                  <span className="text-sm font-semibold">{v}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Navegação */}
        <div className="flex gap-2 pt-2">
          {step > 0 ? (
            <Button variant="outline" onClick={prev} className="flex-1">
              <ChevronLeft className="h-4 w-4 mr-1" /> Voltar
            </Button>
          ) : (
            <Button variant="outline" onClick={onRetry} className="flex-1">
              <RotateCcw className="h-4 w-4 mr-1" /> Regravar
            </Button>
          )}
          <Button onClick={next} disabled={!canNext()} className="flex-1">
            {step === STEPS.length - 1 ? (
              <><Check className="h-4 w-4 mr-1" /> Salvar</>
            ) : (
              <>Próximo <ChevronRight className="h-4 w-4 ml-1" /></>
            )}
          </Button>
        </div>

        <Button variant="ghost" size="sm" onClick={onCancel} className="text-muted-foreground">
          <X className="h-3 w-3 mr-1" /> Cancelar
        </Button>
      </DialogContent>
    </Dialog>
  );
};
