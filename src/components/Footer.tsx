export const Footer = () => {
  return (
    <footer className="w-full border-t border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 mt-auto">
      <div className="container mx-auto px-4 py-6">
        <div className="flex flex-col items-center justify-center gap-2 text-center">
          <div className="space-y-1">
            <p className="text-sm font-medium text-foreground">
              © 2025 Flex Pro Gestão
            </p>
            <p className="text-xs text-muted-foreground">
              Copyright Todos os Direitos Reservados
            </p>
          </div>
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <span>Desenvolvimento</span>
            <span className="font-semibold text-foreground">OSMARJR Sistemas®</span>
          </div>
        </div>
      </div>
    </footer>
  );
};
