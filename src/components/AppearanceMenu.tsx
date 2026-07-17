import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Palette } from "lucide-react";
import { useAppearance, Theme, Density } from "@/hooks/useAppearance";

interface Props {
  variant?: "icon" | "compact";
}

export const AppearanceMenu = ({ variant = "icon" }: Props) => {
  const { theme, density, setTheme, setDensity } = useAppearance();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          className="gap-2 h-10"
          aria-label="Aparência"
          title="Aparência"
        >
          <Palette className="h-4 w-4" />
          {variant === "compact" && <span className="hidden lg:inline">Aparência</span>}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56 bg-popover z-50">
        <DropdownMenuLabel>Tema</DropdownMenuLabel>
        <DropdownMenuRadioGroup value={theme} onValueChange={(v) => setTheme(v as Theme)}>
          <DropdownMenuRadioItem value="dark">Escuro (padrão)</DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="midnight">Midnight (mais escuro)</DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="contrast">Alto contraste</DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
        <DropdownMenuSeparator />
        <DropdownMenuLabel>Densidade</DropdownMenuLabel>
        <DropdownMenuRadioGroup value={density} onValueChange={(v) => setDensity(v as Density)}>
          <DropdownMenuRadioItem value="normal">Normal</DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="compact">Compacto</DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
