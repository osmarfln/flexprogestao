export const Footer = () => {

  return (
    <footer className="w-full border-t border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 mt-auto">
      <div className="container mx-auto px-6 md:px-10 py-5">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-center text-center md:text-left">
          {/* Lado esquerdo */}
          <div className="text-xs text-muted-foreground">
            <p className="font-medium text-foreground">Flex Pro Gestão</p>
            <p>Copyright Todos os Direitos Reservados</p>
          </div>

          {/* Centro */}
          <div className="text-xs text-muted-foreground md:text-center">
            <span>Desenvolvimento</span>
          </div>

          {/* Lado direito */}
          <div className="text-xs md:text-right">
            <a
              href="https://fenixsystens.com.br"
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-foreground hover:text-yellow-400 transition-colors underline underline-offset-2"
            >
              fenixsystens.com.br
            </a>
            <span className="text-muted-foreground"> - by osmarjr sistemas</span>
          </div>
        </div>
      </div>
    </footer>
  );
};
