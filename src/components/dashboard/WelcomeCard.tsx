import { useState, useEffect, useMemo, useCallback } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Clock, Calendar, Sun, Moon, Sunrise, Sunset, AlertTriangle, CheckCircle2, CalendarClock } from "lucide-react";
import { format } from "date-fns";
import { supabase } from "@/integrations/supabase/client";
import { ptBR } from "date-fns/locale";
import flexBg from "@/assets/flex-bg.jpg.asset.json";

interface Tx {
  id: string;
  descricao: string;
  valor: number;
  tipo: string;
  status: string;
  data_vencimento: string;
}

interface WelcomeCardProps {
  userName?: string | null;
  transactions?: Tx[];
}

const parseLocalDate = (dateString: string): Date => {
  const [year, month, day] = dateString.split("-").map(Number);
  return new Date(year, month - 1, day);
};

export const WelcomeCard = ({ userName, transactions = [] }: WelcomeCardProps) => {
  const [currentTime, setCurrentTime] = useState(new Date());
  const [profile, setProfile] = useState<any>(null);

  const fetchProfile = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (user) {
      const { data } = await supabase.from('profiles').select('custom_logo_url').eq('user_id', user.id).maybeSingle();
      setProfile(data);
    }
  }, []);

  useEffect(() => {
    fetchProfile();

    const channel = supabase
      .channel('profile_welcome_changes')
      .on('postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'profiles' },
        () => fetchProfile()
      )
      .subscribe();

    const timer = setInterval(() => {
      setCurrentTime(new Date());
    }, 1000);

    return () => {
      clearInterval(timer);
      supabase.removeChannel(channel);
    };
  }, [fetchProfile]);

  const businessLogo = useMemo(() => {
    if (profile?.custom_logo_url) {
      return `${profile.custom_logo_url}?v=${new Date(profile.updated_at || Date.now()).getTime()}`;
    }
    return null;
  }, [profile]);

  const groups = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const isOpen = (t: Tx) => t.status === "pendente" || t.status === "atrasado";

    const atrasadas = transactions.filter(
      (t) => isOpen(t) && parseLocalDate(t.data_vencimento) < today
    );
    const aVencer = transactions.filter((t) => {
      const d = parseLocalDate(t.data_vencimento);
      const diff = Math.round((d.getTime() - today.getTime()) / 86400000);
      return isOpen(t) && diff >= 0 && diff <= 7;
    });
    const emDia = transactions.filter(
      (t) => t.status === "pago" || t.status === "recebido"
    );
    return { atrasadas, aVencer, emDia };
  }, [transactions]);

  const getGreeting = () => {
    const hour = currentTime.getHours();
    if (hour >= 5 && hour < 12) return { text: "Bom dia", icon: Sunrise, color: "text-amber-400" };
    if (hour >= 12 && hour < 18) return { text: "Boa tarde", icon: Sun, color: "text-orange-400" };
    if (hour >= 18 && hour < 21) return { text: "Boa noite", icon: Sunset, color: "text-purple-400" };
    return { text: "Boa noite", icon: Moon, color: "text-indigo-300" };
  };

  const greeting = getGreeting();
  const GreetingIcon = greeting.icon;
  const rawName = userName || "Usuário";
  const displayName = rawName.toLowerCase() === "administrador" ? "admin" : rawName;

  const stats = [
    {
      key: "atrasadas",
      label: "Atrasadas",
      icon: AlertTriangle,
      items: groups.atrasadas,
      ring: "border-destructive/40",
      glow: "shadow-[0_8px_24px_-12px_hsl(var(--destructive)/0.8)]",
      text: "text-destructive",
      bg: "bg-destructive/10",
      pulse: groups.atrasadas.length > 0,
    },
    {
      key: "emdia",
      label: "Em dia",
      icon: CheckCircle2,
      items: groups.emDia,
      ring: "border-primary/40",
      glow: "shadow-[0_8px_24px_-12px_hsl(var(--primary)/0.8)]",
      text: "text-primary",
      bg: "bg-primary/10",
      pulse: false,
    },
    {
      key: "avencer",
      label: "A vencer",
      icon: CalendarClock,
      items: groups.aVencer,
      ring: "border-emerald-500/40",
      glow: "shadow-[0_8px_24px_-12px_rgba(16,185,129,0.8)]",
      text: "text-emerald-400",
      bg: "bg-emerald-500/10",
      pulse: false,
    },
  ];

  return (
    <Card className="relative overflow-hidden rounded-3xl border-border/60 bg-card/60 backdrop-blur-xl shadow-2xl">
      {/* Marca d'água de fundo */}
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none select-none bg-cover bg-center opacity-[0.14]"
        style={{ backgroundImage: `url(${flexBg.url})` }}
      />
      <div aria-hidden="true" className="absolute inset-0 pointer-events-none bg-gradient-to-br from-background/85 via-background/70 to-background/90" />
      {businessLogo && (
        <div
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none select-none opacity-[0.06] bg-no-repeat bg-center bg-contain"
          style={{ backgroundImage: `url(${businessLogo})` }}
        />
      )}

      <CardContent className="relative z-10 p-4 md:p-6 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="flex items-center gap-3">
            {businessLogo ? (
              <img src={businessLogo} alt="Logo" className="h-11 w-11 rounded-xl object-contain flex-shrink-0 shadow-lg" />
            ) : (
              <div className={`p-3 rounded-2xl bg-muted/40 border border-border/60 ${greeting.color} shadow-[inset_0_1px_0_hsl(var(--foreground)/0.08),0_6px_18px_-10px_rgba(0,0,0,0.9)]`}>
                <GreetingIcon className="h-6 w-6" />
              </div>
            )}
            <div>
              <h2 className="text-lg md:text-2xl font-bold tracking-tight text-foreground">
                {greeting.text}, <span className="text-primary">{displayName}</span>!
              </h2>
              <p className="text-xs md:text-sm text-muted-foreground">Resumo diário das suas contas</p>
            </div>
          </div>

          <div className="flex items-center gap-3 md:gap-4">
            <div className="flex items-center gap-2 text-muted-foreground">
              <Calendar className="h-4 w-4" />
              <span className="text-xs md:text-sm font-medium capitalize">
                {format(currentTime, "EEEE, dd 'de' MMMM", { locale: ptBR })}
              </span>
            </div>
            <div className="flex items-center gap-2 bg-muted/40 border border-border/60 px-3 py-1.5 rounded-2xl shadow-inner">
              <Clock className="h-4 w-4 text-primary" />
              <span className="text-base md:text-xl font-mono font-bold tabular-nums">
                {format(currentTime, "HH:mm:ss")}
              </span>
            </div>
          </div>
        </div>

        {/* Quadro diário */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {stats.map((s) => {
            const Icon = s.icon;
            const total = s.items.reduce((acc, t) => acc + Number(t.valor), 0);
            return (
              <div
                key={s.key}
                className={`rounded-2xl border ${s.ring} ${s.bg} ${s.glow} p-3 md:p-4 backdrop-blur-sm transition-transform hover:-translate-y-0.5`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Icon className={`h-4 w-4 ${s.text} ${s.pulse ? "animate-pulse" : ""}`} />
                    <span className={`text-xs font-semibold uppercase tracking-wide ${s.text}`}>{s.label}</span>
                  </div>
                  <span className={`text-2xl font-black tabular-nums ${s.text} ${s.pulse ? "animate-pulse" : ""}`}>
                    {s.items.length}
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-muted-foreground">
                  R$ {total.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                </p>
                <ul className="mt-2 space-y-1">
                  {s.items.slice(0, 3).map((t) => (
                    <li key={t.id} className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="truncate text-foreground/90">{t.descricao}</span>
                      <span className="shrink-0 text-muted-foreground">
                        {format(parseLocalDate(t.data_vencimento), "dd/MM")}
                      </span>
                    </li>
                  ))}
                  {s.items.length > 3 && (
                    <li className="text-[11px] text-muted-foreground">+{s.items.length - 3} outras</li>
                  )}
                  {s.items.length === 0 && (
                    <li className="text-[11px] text-muted-foreground">Nenhuma</li>
                  )}
                </ul>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
};
