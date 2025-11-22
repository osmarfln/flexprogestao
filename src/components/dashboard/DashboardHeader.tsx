import { Button } from "@/components/ui/button";
import { Wallet, LogOut, Sparkles, Plus } from "lucide-react";

interface DashboardHeaderProps {
  onSignOut: () => void;
  onOpenPoupaFlex: () => void;
  onOpenNewTransaction: () => void;
}

export const DashboardHeader = ({
  onSignOut,
  onOpenPoupaFlex,
  onOpenNewTransaction,
}: DashboardHeaderProps) => {
  return (
    <header className="border-b border-border bg-card">
      <div className="container mx-auto px-4 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-primary rounded-lg">
              <Wallet className="h-6 w-6 text-primary-foreground" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-foreground">Flex Pro</h1>
              <p className="text-sm text-muted-foreground">Gestão Financeira Inteligente</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button onClick={onOpenNewTransaction} size="sm" className="gap-2">
              <Plus className="h-4 w-4" />
              <span className="hidden sm:inline">Novo Lançamento</span>
            </Button>
            <Button onClick={onOpenPoupaFlex} variant="secondary" size="sm" className="gap-2">
              <Sparkles className="h-4 w-4" />
              <span className="hidden sm:inline">Poupa Flex</span>
            </Button>
            <Button onClick={onSignOut} variant="ghost" size="sm" className="gap-2">
              <LogOut className="h-4 w-4" />
              <span className="hidden sm:inline">Sair</span>
            </Button>
          </div>
        </div>
      </div>
    </header>
  );
};