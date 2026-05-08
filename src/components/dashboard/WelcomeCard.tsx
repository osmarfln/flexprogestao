import { useState, useEffect } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Clock, Calendar, Sun, Moon, Sunrise, Sunset } from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import flexproLogo from "@/assets/flexpro-logo.png";

interface WelcomeCardProps {
  userName?: string | null;
}

export const WelcomeCard = ({ userName }: WelcomeCardProps) => {
  const [currentTime, setCurrentTime] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date());
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  const getGreeting = () => {
    const hour = currentTime.getHours();
    if (hour >= 5 && hour < 12) {
      return { text: "Bom dia", icon: Sunrise, color: "text-amber-500" };
    } else if (hour >= 12 && hour < 18) {
      return { text: "Boa tarde", icon: Sun, color: "text-orange-500" };
    } else if (hour >= 18 && hour < 21) {
      return { text: "Boa noite", icon: Sunset, color: "text-purple-500" };
    } else {
      return { text: "Boa noite", icon: Moon, color: "text-indigo-400" };
    }
  };

  const greeting = getGreeting();
  const GreetingIcon = greeting.icon;
  const displayName = userName || "Usuário";

  return (
    <Card className="bg-gradient-to-r from-primary/10 via-primary/5 to-transparent border-primary/20 overflow-hidden relative">
      {/* Logo marca d'água — preenche todo o card */}
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none select-none overflow-hidden"
        style={{
          backgroundImage: `url(/pwa-512x512.png)`,
          backgroundRepeat: "no-repeat",
          backgroundSize: "100% 100%",
          opacity: 0.07,
        }}
      />

      <CardContent className="p-4 md:p-6 relative z-10">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          {/* Saudação */}
          <div className="flex items-center gap-3">
            <div className={`p-2 rounded-full bg-background/50 ${greeting.color}`}>
              <GreetingIcon className="h-6 w-6" />
            </div>
            <div>
              <h2 className="text-lg md:text-xl font-semibold text-foreground">
                {greeting.text}, <span className="text-primary">{displayName}</span>!
              </h2>
              <p className="text-sm text-muted-foreground">
                Bem-vindo ao seu painel financeiro
              </p>
            </div>
          </div>

          {/* Data e Hora */}
          <div className="flex items-center gap-4 md:gap-6">
            {/* Data */}
            <div className="flex items-center gap-2 text-muted-foreground">
              <Calendar className="h-4 w-4" />
              <span className="text-sm md:text-base font-medium capitalize">
                {format(currentTime, "EEEE, dd 'de' MMMM", { locale: ptBR })}
              </span>
            </div>

            {/* Relógio */}
            <div className="flex items-center gap-2 bg-background/50 px-3 py-1.5 rounded-lg">
              <Clock className="h-4 w-4 text-primary" />
              <span className="text-lg md:text-xl font-mono font-bold text-foreground tabular-nums">
                {format(currentTime, "HH:mm:ss")}
              </span>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};
