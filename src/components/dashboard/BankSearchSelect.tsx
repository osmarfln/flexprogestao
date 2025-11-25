import { useState, useEffect } from "react";
import { Check, ChevronsUpDown, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";

type BrazilianBank = Tables<"brazilian_banks">;

interface BankSearchSelectProps {
  value: string;
  onValueChange: (value: string) => void;
  placeholder?: string;
  allowNone?: boolean;
}

export const BankSearchSelect = ({
  value,
  onValueChange,
  placeholder = "Pesquisar banco...",
  allowNone = false,
}: BankSearchSelectProps) => {
  const [open, setOpen] = useState(false);
  const [banks, setBanks] = useState<BrazilianBank[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    loadBanks();
  }, []);

  const loadBanks = async () => {
    try {
      const { data, error } = await supabase
        .from("brazilian_banks")
        .select("*")
        .order("name");

      if (error) throw error;
      setBanks(data || []);
    } catch (error) {
      console.error("Erro ao carregar bancos:", error);
    } finally {
      setIsLoading(false);
    }
  };

  // Filtrar bancos por nome ou código
  const filteredBanks = banks.filter((bank) => {
    const query = searchQuery.toLowerCase();
    const matchName = bank.name.toLowerCase().includes(query);
    const matchCode = bank.code?.toLowerCase().includes(query);
    const matchIspb = bank.ispb.toLowerCase().includes(query);
    return matchName || matchCode || matchIspb;
  });

  const selectedBank = banks.find((bank) => bank.id === value);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          aria-expanded={open}
          className="w-full justify-between"
        >
          {isLoading ? (
            "Carregando..."
          ) : value === "none" ? (
            "Nenhum"
          ) : selectedBank ? (
            <span className="flex items-center gap-2">
              <span className="font-medium">{selectedBank.name}</span>
              {selectedBank.code && (
                <span className="text-xs text-muted-foreground">
                  ({selectedBank.code})
                </span>
              )}
            </span>
          ) : (
            <span className="text-muted-foreground">{placeholder}</span>
          )}
          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[400px] p-0" align="start">
        <Command shouldFilter={false}>
          <div className="flex items-center border-b px-3">
            <Search className="mr-2 h-4 w-4 shrink-0 opacity-50" />
            <CommandInput
              placeholder="Pesquisar por nome ou número..."
              value={searchQuery}
              onValueChange={setSearchQuery}
              className="border-0 focus:ring-0"
            />
          </div>
          <CommandList>
            <CommandEmpty>
              {isLoading ? "Carregando..." : "Nenhum banco encontrado."}
            </CommandEmpty>
            <CommandGroup>
              {allowNone && (
                <CommandItem
                  value="none"
                  onSelect={() => {
                    onValueChange("none");
                    setOpen(false);
                  }}
                >
                  <Check
                    className={cn(
                      "mr-2 h-4 w-4",
                      value === "none" ? "opacity-100" : "opacity-0"
                    )}
                  />
                  <span className="text-muted-foreground">Nenhum</span>
                </CommandItem>
              )}
              {filteredBanks.map((bank) => (
                <CommandItem
                  key={bank.id}
                  value={bank.id}
                  onSelect={() => {
                    onValueChange(bank.id);
                    setOpen(false);
                  }}
                >
                  <Check
                    className={cn(
                      "mr-2 h-4 w-4",
                      value === bank.id ? "opacity-100" : "opacity-0"
                    )}
                  />
                  <div className="flex flex-col">
                    <span className="font-medium">{bank.name}</span>
                    <span className="text-xs text-muted-foreground">
                      {bank.code && `Código: ${bank.code}`}
                      {bank.code && bank.ispb && " • "}
                      {bank.ispb && `ISPB: ${bank.ispb}`}
                    </span>
                  </div>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
};
