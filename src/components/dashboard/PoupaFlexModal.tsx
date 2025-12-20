import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent } from "@/components/ui/card";
import { Transaction } from "@/pages/Dashboard";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Sparkles, TrendingUp, AlertTriangle } from "lucide-react";

interface PoupaFlexModalProps {
  isOpen: boolean;
  onClose: () => void;
  transactions: Transaction[];
}

export const PoupaFlexModal = ({ isOpen, onClose, transactions }: PoupaFlexModalProps) => {
  const [isLoadingDiagnostico, setIsLoadingDiagnostico] = useState(false);
  const [isLoadingAuditoria, setIsLoadingAuditoria] = useState(false);
  const [diagnostico, setDiagnostico] = useState("");
  const [auditoria, setAuditoria] = useState("");

  const gerarDiagnostico = async () => {
    setIsLoadingDiagnostico(true);
    try {
      const receitas = transactions
        .filter((t) => t.tipo === "receita")
        .reduce((acc, t) => acc + Number(t.valor), 0);

      const despesas = transactions
        .filter((t) => t.tipo === "despesa")
        .reduce((acc, t) => acc + Number(t.valor), 0);

      const saldo = receitas - despesas;
      const margem = receitas > 0 ? ((saldo / receitas) * 100).toFixed(1) : "0.0";

      const prompt = `Você é um consultor financeiro. Analise estes dados e forneça um diagnóstico breve (máximo 200 palavras) em português:
      
Receitas: R$ ${receitas.toFixed(2)}
Despesas: R$ ${despesas.toFixed(2)}
Saldo: R$ ${saldo.toFixed(2)}
Margem: ${margem}%

Forneça:
1. Um diagnóstico da situação financeira
2. Três ações práticas sugeridas
3. Uma meta financeira para o próximo mês

Seja direto e objetivo.`;

      const { data, error } = await supabase.functions.invoke("poupa-flex", {
        body: { prompt, type: "diagnostico" },
      });

      if (error) throw error;
      setDiagnostico(data.response);
    } catch (error: any) {
      toast.error("Erro ao gerar diagnóstico: " + error.message);
    } finally {
      setIsLoadingDiagnostico(false);
    }
  };

  const gerarAuditoria = async () => {
    setIsLoadingAuditoria(true);
    try {
      const ultimas50 = transactions.slice(0, 50);
      
      const transacoesTexto = ultimas50
        .map((t) => `${t.descricao} - R$ ${t.valor} - ${t.categoria} - ${t.data_vencimento}`)
        .join("\n");

      const prompt = `Você é um auditor financeiro. Analise estas transações e identifique:

${transacoesTexto}

Identifique e liste:
1. ASSINATURAS RECORRENTES: Transações com valores idênticos ou muito similares que se repetem (ex: Netflix, Spotify, etc)
2. DUPLICIDADES: Pagamentos idênticos em período curto
3. ANOMALIAS: Gastos que fogem drasticamente do padrão

Seja específico e liste apenas problemas reais encontrados. Se não encontrar problemas, diga claramente.`;

      const { data, error } = await supabase.functions.invoke("poupa-flex", {
        body: { prompt, type: "auditoria" },
      });

      if (error) throw error;
      setAuditoria(data.response);
    } catch (error: any) {
      toast.error("Erro ao gerar auditoria: " + error.message);
    } finally {
      setIsLoadingAuditoria(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[700px] w-[92vw] max-h-[90vh] overflow-y-auto px-4 sm:px-6">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base md:text-lg">
            <Sparkles className="h-4 w-4 md:h-5 md:w-5 text-primary" />
            Poupa Flex - Inteligência Financeira
          </DialogTitle>
        </DialogHeader>

        <Tabs defaultValue="diagnostico" className="w-full">
          <TabsList className="grid w-full grid-cols-2 h-auto">
            <TabsTrigger value="diagnostico" className="gap-2 text-xs md:text-sm py-2">
              <TrendingUp className="h-3 w-3 md:h-4 md:w-4" />
              <span className="hidden sm:inline">Diagnóstico Estratégico</span>
              <span className="sm:hidden">Diagnóstico</span>
            </TabsTrigger>
            <TabsTrigger value="auditoria" className="gap-2 text-xs md:text-sm py-2">
              <AlertTriangle className="h-3 w-3 md:h-4 md:w-4" />
              <span className="hidden sm:inline">Auditoria Inteligente</span>
              <span className="sm:hidden">Auditoria</span>
            </TabsTrigger>
          </TabsList>

          <TabsContent value="diagnostico" className="space-y-3 md:space-y-4">
            <Card>
              <CardContent className="pt-6">
                <p className="text-sm text-muted-foreground mb-4">
                  Receba uma análise completa da sua situação financeira com ações práticas e metas para o próximo mês.
                </p>
                <Button
                  onClick={gerarDiagnostico}
                  disabled={isLoadingDiagnostico}
                  className="w-full gap-2"
                >
                  <Sparkles className="h-4 w-4" />
                  {isLoadingDiagnostico ? "Analisando..." : "Gerar Diagnóstico"}
                </Button>
              </CardContent>
            </Card>

            {diagnostico && (
              <Card className="bg-muted/50">
                <CardContent className="pt-6">
                  <div className="prose prose-sm max-w-none">
                    <div className="whitespace-pre-wrap text-foreground">{diagnostico}</div>
                  </div>
                </CardContent>
              </Card>
            )}
          </TabsContent>

          <TabsContent value="auditoria" className="space-y-3 md:space-y-4">
            <Card>
              <CardContent className="pt-6">
                <p className="text-sm text-muted-foreground mb-4">
                  Analise suas últimas 50 transações para identificar assinaturas recorrentes, duplicidades e anomalias.
                </p>
                <Button
                  onClick={gerarAuditoria}
                  disabled={isLoadingAuditoria}
                  className="w-full gap-2"
                >
                  <AlertTriangle className="h-4 w-4" />
                  {isLoadingAuditoria ? "Auditando..." : "Iniciar Auditoria"}
                </Button>
              </CardContent>
            </Card>

            {auditoria && (
              <Card className="bg-muted/50">
                <CardContent className="pt-6">
                  <div className="prose prose-sm max-w-none">
                    <div className="whitespace-pre-wrap text-foreground">{auditoria}</div>
                  </div>
                </CardContent>
              </Card>
            )}
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
};