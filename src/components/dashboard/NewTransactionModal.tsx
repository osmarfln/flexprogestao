import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import type { Tables } from "@/integrations/supabase/types";

interface NewTransactionModalProps {
  isOpen: boolean;
  onClose: () => void;
  onTransactionSaved: () => void;
}

const categorias = [
  "Alimentação",
  "Transporte",
  "Saúde",
  "Lazer",
  "Compras",
  "Serviços",
  "Salário",
  "Freelance",
  "Investimentos",
  "Energia",
  "Água",
  "Internet",
  "Telefone",
  "IPTU",
  "Faculdade",
  "Colégio",
  "Jantar",
  "Estética e Beleza",
  "Streaming TV",
  "Outros",
];

export const NewTransactionModal = ({
  isOpen,
  onClose,
  onTransactionSaved,
}: NewTransactionModalProps) => {
  const [descricao, setDescricao] = useState("");
  const [valor, setValor] = useState("");
  const [tipo, setTipo] = useState<"receita" | "despesa">("despesa");
  const [categoria, setCategoria] = useState("");
  const [dataVencimento, setDataVencimento] = useState("");
  const [bancoId, setBancoId] = useState("");
  const [bancos, setBancos] = useState<Tables<"brazilian_banks">[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isLoadingBancos, setIsLoadingBancos] = useState(false);

  useEffect(() => {
    if (isOpen) {
      loadBancos();
    }
  }, [isOpen]);

  const loadBancos = async () => {
    setIsLoadingBancos(true);
    try {
      const { data, error } = await supabase
        .from("brazilian_banks")
        .select("*")
        .order("name");

      if (error) throw error;
      setBancos(data || []);
    } catch (error: any) {
      toast.error("Erro ao carregar bancos: " + error.message);
    } finally {
      setIsLoadingBancos(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Usuário não autenticado");

      const { error } = await supabase.from("transactions").insert({
        user_id: user.id,
        descricao,
        valor: parseFloat(valor),
        tipo,
        categoria,
        data_vencimento: dataVencimento,
        bank_account_id: bancoId || null,
        status: tipo === "receita" ? "receita" : "pendente",
      });

      if (error) throw error;

      toast.success("Lançamento criado com sucesso!");
      onTransactionSaved();
      resetForm();
    } catch (error: any) {
      toast.error("Erro ao criar lançamento: " + error.message);
    } finally {
      setIsLoading(false);
    }
  };

  const resetForm = () => {
    setDescricao("");
    setValor("");
    setTipo("despesa");
    setCategoria("");
    setDataVencimento("");
    setBancoId("");
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[500px] w-[95vw] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-base md:text-lg">Novo Lançamento</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-3 md:space-y-4">
          <div className="space-y-2">
            <Label htmlFor="tipo">Tipo</Label>
            <Select value={tipo} onValueChange={(value: any) => setTipo(value)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="receita">Receita</SelectItem>
                <SelectItem value="despesa">Despesa</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="descricao">Descrição</Label>
            <Input
              id="descricao"
              value={descricao}
              onChange={(e) => setDescricao(e.target.value)}
              placeholder="Ex: Almoço com cliente"
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="valor">Valor (R$)</Label>
            <Input
              id="valor"
              type="number"
              step="0.01"
              value={valor}
              onChange={(e) => setValor(e.target.value)}
              placeholder="0,00"
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="categoria">Categoria</Label>
            <Select value={categoria} onValueChange={setCategoria} required>
              <SelectTrigger>
                <SelectValue placeholder="Selecione uma categoria" />
              </SelectTrigger>
              <SelectContent>
                {categorias.map((cat) => (
                  <SelectItem key={cat} value={cat}>
                    {cat}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="banco">Banco/Cooperativa</Label>
            <Select value={bancoId} onValueChange={setBancoId}>
              <SelectTrigger>
                <SelectValue placeholder={isLoadingBancos ? "Carregando..." : "Selecione um banco (opcional)"} />
              </SelectTrigger>
              <SelectContent className="max-h-[300px]">
                {bancos.map((banco) => (
                  <SelectItem key={banco.id} value={banco.id}>
                    {banco.code ? `${banco.code} - ` : ""}{banco.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="data">Data de Vencimento</Label>
            <Input
              id="data"
              type="date"
              value={dataVencimento}
              onChange={(e) => setDataVencimento(e.target.value)}
              required
            />
          </div>

          <div className="flex gap-2">
            <Button type="button" variant="outline" onClick={onClose} className="flex-1">
              Cancelar
            </Button>
            <Button type="submit" disabled={isLoading} className="flex-1">
              {isLoading ? "Salvando..." : "Salvar"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
};