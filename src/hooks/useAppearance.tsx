import { createContext, useContext, useEffect, useState, ReactNode } from "react";

export type Theme = "dark" | "midnight" | "contrast";
export type Density = "normal" | "compact";

interface AppearanceCtx {
  theme: Theme;
  density: Density;
  setTheme: (t: Theme) => void;
  setDensity: (d: Density) => void;
}

const STORAGE_KEY = "flexpro.appearance";
const Ctx = createContext<AppearanceCtx | null>(null);

function load(): { theme: Theme; density: Density } {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const p = JSON.parse(raw);
      return {
        theme: (p.theme as Theme) || "dark",
        density: (p.density as Density) || "normal",
      };
    }
  } catch {}
  return { theme: "dark", density: "normal" };
}

function apply(theme: Theme, density: Density) {
  const html = document.documentElement;
  html.setAttribute("data-theme", theme);
  html.setAttribute("data-density", density);
}

export function AppearanceProvider({ children }: { children: ReactNode }) {
  const initial = load();
  const [theme, setThemeState] = useState<Theme>(initial.theme);
  const [density, setDensityState] = useState<Density>(initial.density);

  useEffect(() => {
    apply(theme, density);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ theme, density }));
    } catch {}
  }, [theme, density]);

  return (
    <Ctx.Provider
      value={{ theme, density, setTheme: setThemeState, setDensity: setDensityState }}
    >
      {children}
    </Ctx.Provider>
  );
}

export function useAppearance() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useAppearance must be used within AppearanceProvider");
  return ctx;
}
