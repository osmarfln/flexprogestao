import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, CheckCircle2, Copy } from "lucide-react";
import { toast } from "sonner";

export default function PagarMensalidade() {
  const navigate = useNavigate();
  const chavePix = "48991090922";
  const valorMensalidade = "R$ 14,90";

  const beneficios = [
    "Controle completo de receitas e despesas",
    "Gestão de transações com categorias personalizadas",
    "Relatórios financeiros detalhados e gráficos",
    "Sistema de pagamento de contas organizadas",
    "Controle de vencimentos e lembretes",
    "Dashboard com visão geral das finanças",
    "Acesso multiplataforma (Web e Mobile)",
    "Armazenamento seguro na nuvem",
    "Backup automático dos dados",
    "Suporte técnico especializado",
    "Atualizações constantes e novas funcionalidades",
    "Interface moderna e intuitiva"
  ];

  const copyPixKey = () => {
    navigator.clipboard.writeText(chavePix);
    toast.success("Chave Pix copiada!");
  };

  return (
    <div className="min-h-screen bg-background">
      <div className="container mx-auto px-4 py-8">
        <Button
          variant="ghost"
          onClick={() => navigate("/")}
          className="mb-6"
        >
          <ArrowLeft className="mr-2 h-4 w-4" />
          Voltar
        </Button>

        <div className="max-w-4xl mx-auto space-y-8">
          <div className="text-center space-y-4">
            <h1 className="text-4xl font-bold text-foreground">
              Pagar Mensalidade
            </h1>
            <p className="text-muted-foreground text-lg">
              Continue aproveitando todos os recursos do Flex Pro Gestão
            </p>
          </div>

          <Card className="border-2">
            <CardHeader className="text-center">
              <CardTitle className="text-2xl">Plano Mensal</CardTitle>
              <CardDescription>
                Acesso completo a todas as funcionalidades
              </CardDescription>
              <div className="pt-4">
                <span className="text-5xl font-bold text-primary">
                  {valorMensalidade}
                </span>
                <span className="text-muted-foreground">/mês</span>
              </div>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="bg-muted/50 p-6 rounded-lg space-y-4">
                <h3 className="font-semibold text-lg text-center">
                  Pagamento via Pix
                </h3>
                <div className="flex items-center justify-center gap-3">
                  <code className="bg-background px-4 py-2 rounded border text-lg font-mono">
                    {chavePix}
                  </code>
                  <Button
                    variant="outline"
                    size="icon"
                    onClick={copyPixKey}
                  >
                    <Copy className="h-4 w-4" />
                  </Button>
                </div>
                <p className="text-sm text-muted-foreground text-center">
                  Clique no ícone para copiar a chave Pix
                </p>
              </div>

              <div className="space-y-4">
                <h3 className="font-semibold text-lg text-center">
                  Por que vale a pena?
                </h3>
                <p className="text-muted-foreground text-center">
                  Com apenas {valorMensalidade} por mês, você tem acesso a uma plataforma completa de gestão financeira que vai transformar o controle das suas finanças pessoais ou do seu negócio.
                </p>
              </div>

              <div className="space-y-3">
                <h3 className="font-semibold text-lg">Benefícios inclusos:</h3>
                <div className="grid gap-2">
                  {beneficios.map((beneficio, index) => (
                    <div key={index} className="flex items-start gap-3">
                      <CheckCircle2 className="h-5 w-5 text-primary flex-shrink-0 mt-0.5" />
                      <span className="text-sm text-foreground">{beneficio}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-primary/10 p-6 rounded-lg text-center space-y-3">
                <Badge variant="secondary" className="text-sm">
                  Investimento Inteligente
                </Badge>
                <p className="text-sm text-muted-foreground">
                  Menos de 50 centavos por dia para ter o controle total das suas finanças
                </p>
              </div>

              <div className="text-center pt-4 space-y-2">
                <p className="text-sm font-semibold text-foreground">
                  Sistema desenvolvido por
                </p>
                <p className="text-lg font-bold text-primary">
                  OSMARJR Sistemas®
                </p>
                <p className="text-sm text-muted-foreground">
                  Agradecemos pela sua confiança!
                </p>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-muted/50">
            <CardContent className="pt-6">
              <div className="text-center space-y-2">
                <p className="text-sm text-muted-foreground">
                  Após realizar o pagamento, seu acesso continuará ativo automaticamente.
                </p>
                <p className="text-xs text-muted-foreground">
                  Em caso de dúvidas, entre em contato com o suporte.
                </p>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
