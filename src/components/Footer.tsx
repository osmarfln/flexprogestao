import { Button } from "@/components/ui/button";
import { useNavigate } from "react-router-dom";
import { CreditCard } from "lucide-react";

export const Footer = () => {
  const navigate = useNavigate();

  return (
    <footer className="w-full border-t border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 mt-auto">
      <div className="container mx-auto px-4 py-6">
        <div className="flex flex-col items-center justify-center gap-4 text-center">
          <Button
            onClick={() => navigate("/pagar-mensalidade")}
            variant="default"
            size="lg"
            className="gap-2"
          >
            <CreditCard className="h-5 w-5" />
            Pagar Mensalidade
          </Button>
          
          <div className="space-y-1">
            <p className="text-sm font-medium text-foreground">
              © 2025 Flex Pro Gestão
            </p>
            <p className="text-xs text-muted-foreground">
              Copyright Todos os Direitos Reservados
            </p>
          </div>
          <div className="flex flex-col items-center gap-0.5 text-xs text-muted-foreground">
            <div className="flex items-center gap-1.5">
              <span>Desenvolvimento</span>
              <span className="font-semibold text-foreground">OSMARJR Sistemas®</span>
            </div>
            <a
              href="https://osmarjrsistemas.com"
              target="_blank"
              rel="noopener noreferrer"
              className="text-[10px] text-primary underline underline-offset-2 hover:opacity-80 transition-opacity"
            >
              suporte clica aqui
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
};
