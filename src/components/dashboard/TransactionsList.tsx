import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Transaction, Bank } from "@/pages/Dashboard";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { CreditCard, Trash2, Eye, Search, X, Pencil, Save, FileText } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useState, useEffect } from "react";
import type { Tables } from "@/integrations/supabase/types";
import { INCOME_CATEGORIES, EXPENSE_CATEGORIES } from "@/constants/categories";
import { BankSearchSelect } from "./BankSearchSelect";

// Helper para converter string de data para Date local (evita problemas de fuso horário)
const parseLocalDate = (dateString: string): Date => {
  const [year, month, day] = dateString.split('-').map(Number);
  return new Date(year, month - 1, day);
};

interface TransactionsListProps {
  transactions: Transaction[];
  allTransactions?: Transaction[];
  banks: Bank[];
  onPayTransaction: (transaction: Transaction) => void;
  onRefresh: () => void;
}

export const TransactionsList = ({
  transactions,
  allTransactions,
  banks,
  onPayTransaction,
  onRefresh,
}: TransactionsListProps) => {
  const [activeTab, setActiveTab] = useState("todos");
  const [selectedTransaction, setSelectedTransaction] = useState<Transaction | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedBankName, setSelectedBankName] = useState<string | null>(null);
  
  // Estados para controle de edição
  const [isEditing, setIsEditing] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [editDescricao, setEditDescricao] = useState("");
  const [editValor, setEditValor] = useState("");
  const [editTipo, setEditTipo] = useState<"receita" | "despesa">("despesa");
  const [editCategoria, setEditCategoria] = useState("");
  const [editDataVencimento, setEditDataVencimento] = useState("");
  const [editBankAccountId, setEditBankAccountId] = useState("");
  const [editMethod, setEditMethod] = useState("");
  const [editAgency, setEditAgency] = useState("");
  const [editAccountNumber, setEditAccountNumber] = useState("");
  const [editAttachmentPath, setEditAttachmentPath] = useState("");
  const [editObservacao, setEditObservacao] = useState("");
  
  // Estados para anexo
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [attachmentUrl, setAttachmentUrl] = useState<string | null>(null);

  // Buscar nome do banco brasileiro e URL do anexo quando uma transação é selecionada
  useEffect(() => {
    const fetchBankName = async () => {
      if (selectedTransaction?.bank_account_id) {
        console.log('🏦 Buscando banco com ID:', selectedTransaction.bank_account_id);
        const { data: bank, error } = await supabase
          .from('brazilian_banks')
          .select('name')
          .eq('id', selectedTransaction.bank_account_id)
          .maybeSingle();
        
        if (error) {
          console.error('❌ Erro ao buscar banco:', error);
        }
        
        if (bank) {
          console.log('✅ Banco encontrado:', bank.name);
          setSelectedBankName(bank.name);
        } else {
          console.log('⚠️ Banco não encontrado para ID:', selectedTransaction.bank_account_id);
          setSelectedBankName(null);
        }
      } else {
        setSelectedBankName(null);
      }
    };

    const fetchAttachmentUrl = async () => {
      if (selectedTransaction?.attachment_path) {
        console.log('📎 Buscando URL do anexo:', selectedTransaction.attachment_path);
        const { data, error } = await supabase.storage
          .from('transaction-attachments')
          .createSignedUrl(selectedTransaction.attachment_path, 3600); // 1 hora de validade
        
        if (error) {
          console.error('❌ Erro ao gerar URL do anexo:', error);
          setAttachmentUrl(null);
        } else if (data) {
          console.log('✅ URL do anexo gerada');
          setAttachmentUrl(data.signedUrl);
        }
      } else {
        setAttachmentUrl(null);
      }
    };

    fetchBankName();
    fetchAttachmentUrl();
  }, [selectedTransaction?.bank_account_id, selectedTransaction?.attachment_path]);

  const filterTransactions = (status: string) => {
    // Se houver termo de busca, buscar em TODAS as transações
    const sourceTransactions = searchTerm.trim() && allTransactions ? allTransactions : transactions;
    
    let filtered = status === "todos" ? sourceTransactions : sourceTransactions.filter((t) => t.status === status);
    
    // Aplicar busca se houver termo de pesquisa
    if (searchTerm.trim()) {
      const search = searchTerm.toLowerCase().trim();
      console.log('🔍 Buscando por:', search);
      console.log('📊 Total de transações para buscar:', sourceTransactions.length);
      
      filtered = filtered.filter((t) => {
        // Buscar em descrição (nome do lançamento)
        const descricaoLower = (t.descricao || '').toLowerCase();
        const matchDescription = descricaoLower.includes(search);
        
        // Buscar em categoria
        const categoriaLower = (t.categoria || '').toLowerCase();
        const matchCategory = categoriaLower.includes(search);
        
        // Buscar em valor (permitir busca por números parciais)
        const valorString = (t.valor || 0).toString();
        const searchDigits = search.replace(/[^\d]/g, '');
        const matchValue = searchDigits.length > 0 && valorString.includes(searchDigits);
        
        if (matchDescription) {
          console.log('✅ Match encontrado em descrição:', t.descricao);
        }
        
        return matchDescription || matchCategory || matchValue;
      });
      
      console.log('📋 Resultados encontrados:', filtered.length);
    }
    
    return filtered;
  };

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat("pt-BR", {
      style: "currency",
      currency: "BRL",
    }).format(value);
  };

  const getStatusBadge = (status: string, tipo?: string) => {
    const variants: Record<string, { variant: "success" | "outline" | "destructive"; label: string }> = {
      pendente: { variant: "outline", label: tipo === "receita" ? "A Receber" : "Pendente" },
      pago: { variant: "success", label: tipo === "receita" ? "Recebido" : "Pago" },
      atrasado: { variant: "destructive", label: "Atrasado" },
    };

    const config = variants[status] || variants.pendente;
    return <Badge variant={config.variant} className="text-[10px] px-2 py-0 h-5 font-bold uppercase tracking-wider">{config.label}</Badge>;
  };

  const getBankInfo = (bankId?: string) => {
    if (!bankId) return null;
    const bank = banks.find((b) => b.id === bankId);
    return bank ? `${bank.icon} ${bank.name}` : null;
  };

  const getPaymentMethodLabel = (method?: string | null) => {
    const methods: Record<string, string> = {
      "Pix": "PIX",
      "Débito": "Débito",
      "Crédito": "Crédito",
      "Dinheiro": "Dinheiro",
      "Transferência": "Transferência",
    };
    return method ? methods[method] || method : "Não informado";
  };

  const handleDelete = async (id: string) => {
    try {
      const { error } = await supabase.from("transactions").delete().eq("id", id);
      if (error) throw error;
      toast.success("Transação excluída com sucesso!");
      onRefresh();
    } catch (error: any) {
      toast.error("Erro ao excluir transação: " + error.message);
    }
  };


  // Formas de pagamento
  const paymentMethods = [
    { value: "Pix", label: "PIX" },
    { value: "Débito", label: "Débito" },
    { value: "Crédito", label: "Crédito" },
    { value: "Dinheiro", label: "Dinheiro" },
    { value: "Transferência", label: "Transferência" },
  ];

  // Iniciar modo de edição
  const handleStartEdit = async () => {
    if (!selectedTransaction) return;
    
    setEditDescricao(selectedTransaction.descricao);
    setEditValor(selectedTransaction.valor.toString());
    setEditTipo(selectedTransaction.tipo as "receita" | "despesa");
    setEditCategoria(selectedTransaction.categoria);
    setEditDataVencimento(selectedTransaction.data_vencimento);
    setEditBankAccountId(selectedTransaction.bank_account_id || "");
    setEditMethod(selectedTransaction.method || "none");
    setEditAgency(selectedTransaction.agency || "");
    setEditAccountNumber(selectedTransaction.account_number || "");
    setEditAttachmentPath(selectedTransaction.attachment_path || "");
    setEditObservacao((selectedTransaction as any).observacao || "");
    
    // Carregar URL do anexo se existir
    if (selectedTransaction.attachment_path) {
      const { data } = supabase.storage
        .from('transaction-attachments')
        .getPublicUrl(selectedTransaction.attachment_path);
      setAttachmentUrl(data.publicUrl);
    } else {
      setAttachmentUrl(null);
    }
    
    setIsEditing(true);
  };

  // Cancelar edição
  const handleCancelEdit = () => {
    setIsEditing(false);
    setSelectedFile(null);
    setAttachmentUrl(null);
  };

  // Upload de arquivo
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      // Validar tamanho (5MB)
      if (file.size > 5242880) {
        toast.error("Arquivo muito grande. Máximo 5MB.");
        return;
      }
      
      // Validar tipo
      const allowedTypes = ['image/jpeg', 'image/png', 'image/jpg', 'image/webp', 'application/pdf'];
      if (!allowedTypes.includes(file.type)) {
        toast.error("Tipo de arquivo não permitido. Use JPG, PNG, WEBP ou PDF.");
        return;
      }
      
      setSelectedFile(file);
    }
  };

  // Remover anexo existente
  const handleRemoveAttachment = async () => {
    if (!selectedTransaction || !editAttachmentPath) return;
    
    try {
      const { error } = await supabase.storage
        .from('transaction-attachments')
        .remove([editAttachmentPath]);
      
      if (error) throw error;
      
      setEditAttachmentPath("");
      setAttachmentUrl(null);
      toast.success("Anexo removido!");
    } catch (error: any) {
      toast.error("Erro ao remover anexo: " + error.message);
    }
  };

  // Salvar edição
  const handleUpdate = async () => {
    if (!selectedTransaction) return;
    
    try {
      setIsLoading(true);
      
      // Validações básicas
      if (!editDescricao || !editValor || !editCategoria || !editDataVencimento) {
        toast.error("Preencha todos os campos obrigatórios");
        return;
      }

      let attachmentPath = editAttachmentPath;

      // Upload de novo arquivo se selecionado
      if (selectedFile) {
        setUploadingFile(true);
        
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) throw new Error("Usuário não autenticado");

        const fileExt = selectedFile.name.split('.').pop();
        const fileName = `${user.id}/${Date.now()}.${fileExt}`;

        const { error: uploadError } = await supabase.storage
          .from('transaction-attachments')
          .upload(fileName, selectedFile);

        if (uploadError) throw uploadError;

        // Remover arquivo antigo se existir
        if (editAttachmentPath) {
          await supabase.storage
            .from('transaction-attachments')
            .remove([editAttachmentPath]);
        }

        attachmentPath = fileName;
        setUploadingFile(false);
      }

      // Atualizar no Supabase
      const { error } = await supabase
        .from("transactions")
        .update({
          descricao: editDescricao,
          valor: parseFloat(editValor),
          tipo: editTipo,
          categoria: editCategoria,
          data_vencimento: editDataVencimento,
          bank_account_id: editBankAccountId && editBankAccountId !== "none" ? editBankAccountId : null,
          method: editMethod && editMethod !== "none" ? editMethod : null,
          agency: editAgency || null,
          account_number: editAccountNumber || null,
          attachment_path: attachmentPath || null,
          observacao: editObservacao || null,
        })
        .eq("id", selectedTransaction.id);

      if (error) throw error;

      toast.success("Lançamento atualizado com sucesso!");
      setIsEditing(false);
      setSelectedFile(null);
      onRefresh(); // Atualizar lista
      
    } catch (error: any) {
      toast.error("Erro ao atualizar: " + error.message);
    } finally {
      setIsLoading(false);
      setUploadingFile(false);
    }
  };

  const renderTransactions = (filteredTransactions: Transaction[]) => {
    if (filteredTransactions.length === 0) {
      return (
        <div className="text-center py-8 text-muted-foreground">
          Nenhuma transação encontrada nesta categoria.
        </div>
      );
    }

    return filteredTransactions.map((transaction) => (
              <div
                key={transaction.id}
                className="flex flex-col md:flex-row md:items-center md:justify-between p-3 border border-border/50 rounded-xl hover:bg-muted/30 transition-all gap-3 bg-card/20 group"
              >
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1 flex-wrap">
                    <h3 className="font-semibold text-foreground text-sm md:text-base">{transaction.descricao}</h3>
                    {getStatusBadge(transaction.status, transaction.tipo)}
                  </div>
                  <div className="text-xs md:text-sm text-muted-foreground space-y-0.5">
                    <p>Categoria: {transaction.categoria}</p>
                    <p>
                      {transaction.tipo === "receita" ? "Transação:" : "Vencimento:"}{" "}
                      {format(parseLocalDate(transaction.data_vencimento), "dd/MM/yyyy", {
                        locale: ptBR,
                      })}
                    </p>
                    {getBankInfo(transaction.bank_account_id) && (
                      <p>Banco: {getBankInfo(transaction.bank_account_id)}</p>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between md:justify-end gap-3 md:gap-4">
                  <div
                    className={`text-base md:text-lg font-bold ${
                      transaction.tipo === "receita" ? "text-green-600" : "text-red-600"
                    }`}
                  >
                    {transaction.tipo === "receita" ? "+" : "-"}
                    {formatCurrency(Number(transaction.valor))}
                  </div>

                  <div className="flex gap-1">
                    <Dialog>
                      <DialogTrigger asChild>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => setSelectedTransaction(transaction)}
                          className="h-8 w-8 p-0 hover:bg-primary/10 hover:text-primary transition-colors"
                        >
                          <Eye className="h-4 w-4" />
                        </Button>
                      </DialogTrigger>
                      <DialogContent className="max-w-md max-h-[85vh] overflow-y-auto">
                        <DialogHeader>
                          <div className="flex items-center justify-between">
                            <div>
                              <DialogTitle>Detalhes</DialogTitle>
                              <DialogDescription>
                                {transaction.tipo === "receita" ? "Receita" : "Despesa"}
                              </DialogDescription>
                            </div>
                            {!isEditing && (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={handleStartEdit}
                                className="gap-2"
                              >
                                <Pencil className="h-4 w-4" />
                                Editar
                              </Button>
                            )}
                          </div>
                        </DialogHeader>
                        {selectedTransaction && !isEditing && (
                          <div className="space-y-3">
                            <div>
                              <label className="text-xs font-medium text-muted-foreground">Descrição</label>
                              <p className="text-sm font-semibold">{selectedTransaction.descricao}</p>
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                              <div>
                                <label className="text-xs font-medium text-muted-foreground">Valor</label>
                                <p className={`text-base font-bold ${
                                  selectedTransaction.tipo === "receita" ? "text-green-600" : "text-red-600"
                                }`}>
                                  {selectedTransaction.tipo === "receita" ? "+" : "-"}
                                  {formatCurrency(Number(selectedTransaction.valor))}
                                </p>
                              </div>
                              <div>
                                <label className="text-xs font-medium text-muted-foreground">Status</label>
                                <div className="mt-1">
                                  {getStatusBadge(selectedTransaction.status, selectedTransaction.tipo)}
                                </div>
                              </div>
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                              <div>
                                <label className="text-xs font-medium text-muted-foreground">Tipo</label>
                                <p className="text-sm capitalize">{selectedTransaction.tipo}</p>
                              </div>
                              <div>
                                <label className="text-xs font-medium text-muted-foreground">Categoria</label>
                                <p className="text-sm">{selectedTransaction.categoria}</p>
                              </div>
                            </div>
                            {(selectedTransaction as any).observacao && (
                              <div>
                                <label className="text-xs font-medium text-muted-foreground">Observação</label>
                                <p className="text-sm text-muted-foreground">{(selectedTransaction as any).observacao}</p>
                              </div>
                            )}
                            <div className="border-t pt-3">
                              <h4 className="text-sm font-semibold mb-2">Pagamento</h4>
                              <div className="space-y-2">
                                <div className="grid grid-cols-2 gap-3">
                                  <div>
                                    <label className="text-xs font-medium text-muted-foreground">
                                      {selectedTransaction.tipo === "receita" ? "Data da Transação" : "Vencimento"}
                                    </label>
                                    <p className="text-sm">
                                      {format(parseLocalDate(selectedTransaction.data_vencimento), "dd/MM/yyyy", { locale: ptBR })}
                                    </p>
                                  </div>
                                  {selectedTransaction.payment_date && (
                                    <div>
                                      <label className="text-xs font-medium text-muted-foreground">
                                        {selectedTransaction.tipo === "receita" ? "Recebido em" : "Pago em"}
                                      </label>
                                      <p className="text-sm text-green-600 font-medium">
                                        {format(new Date(selectedTransaction.payment_date), "dd/MM/yyyy", { locale: ptBR })}
                                      </p>
                                    </div>
                                  )}
                                </div>
                                <div>
                                  <label className="text-xs font-medium text-muted-foreground">Forma</label>
                                  <p className="text-sm">{getPaymentMethodLabel(selectedTransaction.method)}</p>
                                </div>
                                {selectedTransaction.bank_account_id && selectedBankName && (
                                  <div>
                                    <label className="text-xs font-medium text-muted-foreground">Banco</label>
                                    <p className="text-sm font-medium">{selectedBankName}</p>
                                  </div>
                                )}
                                {selectedTransaction.agency && (
                                  <div className="grid grid-cols-2 gap-3">
                                    <div>
                                      <label className="text-xs font-medium text-muted-foreground">Agência</label>
                                      <p className="text-sm">{selectedTransaction.agency}</p>
                                    </div>
                                    {selectedTransaction.account_number && (
                                      <div>
                                        <label className="text-xs font-medium text-muted-foreground">Conta</label>
                                        <p className="text-sm">{selectedTransaction.account_number}</p>
                                      </div>
                                    )}
                                  </div>
                                )}
                              </div>
                            </div>
                            <div className="border-t pt-2">
                              <label className="text-xs font-medium text-muted-foreground">Criado em</label>
                              <p className="text-xs">
                                {format(new Date(selectedTransaction.created_at), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR })}
                              </p>
                            </div>
                            
                            {selectedTransaction.attachment_path && attachmentUrl && (
                              <div className="border-t pt-3">
                                <label className="text-xs font-medium text-muted-foreground mb-2 block">Comprovante</label>
                                <div className="relative group">
                                  {selectedTransaction.attachment_path.toLowerCase().endsWith('.pdf') ? (
                                    <div className="w-full h-48 flex flex-col items-center justify-center rounded-lg border bg-muted/50">
                                      <FileText className="h-16 w-16 text-muted-foreground mb-2" />
                                      <span className="text-sm text-muted-foreground">Documento PDF</span>
                                    </div>
                                  ) : (
                                    <img
                                      src={attachmentUrl}
                                      alt="Comprovante"
                                      className="w-full h-48 object-cover rounded-lg border"
                                      onError={(e) => {
                                        console.error('❌ Erro ao carregar imagem do comprovante');
                                        e.currentTarget.style.display = 'none';
                                      }}
                                    />
                                  )}
                                  <Button
                                    size="sm"
                                    variant="secondary"
                                    className="mt-2 w-full"
                                    onClick={() => window.open(attachmentUrl, '_blank')}
                                  >
                                    {selectedTransaction.attachment_path.toLowerCase().endsWith('.pdf') ? 'Abrir PDF' : 'Visualizar em tela cheia'}
                                  </Button>
                                </div>
                              </div>
                            )}
                          </div>
                        )}
                        
                        {selectedTransaction && isEditing && (
                          <div className="space-y-4">
                            <div>
                              <label className="text-xs font-medium text-muted-foreground">Descrição *</label>
                              <Input
                                value={editDescricao}
                                onChange={(e) => setEditDescricao(e.target.value)}
                                placeholder="Ex: Conta de luz"
                                className="mt-1"
                              />
                            </div>
                            
                            <div className="grid grid-cols-2 gap-3">
                              <div>
                                <label className="text-xs font-medium text-muted-foreground">Valor *</label>
                                <Input
                                  type="number"
                                  step="0.01"
                                  value={editValor}
                                  onChange={(e) => setEditValor(e.target.value)}
                                  placeholder="0.00"
                                  className="mt-1"
                                />
                              </div>
                              <div>
                                <label className="text-xs font-medium text-muted-foreground">Tipo *</label>
                                <Select value={editTipo} onValueChange={(value: "receita" | "despesa") => setEditTipo(value)}>
                                  <SelectTrigger className="mt-1">
                                    <SelectValue />
                                  </SelectTrigger>
                                  <SelectContent>
                                    <SelectItem value="despesa">Despesa</SelectItem>
                                    <SelectItem value="receita">Receita</SelectItem>
                                  </SelectContent>
                                </Select>
                              </div>
                            </div>
                            
                            <div>
                              <label className="text-xs font-medium text-muted-foreground">Categoria *</label>
                              <Select value={editCategoria} onValueChange={setEditCategoria}>
                                <SelectTrigger className="mt-1">
                                  <SelectValue placeholder="Selecione" />
                                </SelectTrigger>
                                <SelectContent>
                                  {(editTipo === "receita" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES).map((cat) => (
                                    <SelectItem key={cat} value={cat}>{cat}</SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            </div>
                            
                            <div>
                              <label className="text-xs font-medium text-muted-foreground">
                                {editTipo === "receita" ? "Data da Transação *" : "Data de Vencimento *"}
                              </label>
                              <Input
                                type="date"
                                value={editDataVencimento}
                                onChange={(e) => setEditDataVencimento(e.target.value)}
                                className="mt-1"
                              />
                            </div>
                            
                            <div>
                              <label className="text-xs font-medium text-muted-foreground">Observação</label>
                              <Input
                                value={editObservacao}
                                onChange={(e) => setEditObservacao(e.target.value)}
                                placeholder="Ex: Justificativa ou detalhes adicionais"
                                className="mt-1"
                              />
                            </div>
                            
                            <div className="border-t pt-3">
                              <h4 className="text-sm font-semibold mb-3">Informações de Pagamento</h4>
                              
                              <div className="space-y-3">
                                <div>
                                  <label className="text-xs font-medium text-muted-foreground">Banco</label>
                                  <div className="mt-1">
                                    <BankSearchSelect
                                      value={editBankAccountId}
                                      onValueChange={setEditBankAccountId}
                                      placeholder="Pesquisar banco por nome ou número..."
                                      allowNone={true}
                                    />
                                  </div>
                                </div>
                                
                                <div>
                                  <label className="text-xs font-medium text-muted-foreground">Forma de Pagamento</label>
                                  <Select value={editMethod} onValueChange={setEditMethod}>
                                    <SelectTrigger className="mt-1">
                                      <SelectValue placeholder="Selecione (opcional)" />
                                    </SelectTrigger>
                                    <SelectContent>
                                      <SelectItem value="none">Não informado</SelectItem>
                                      {paymentMethods.map((method) => (
                                        <SelectItem key={method.value} value={method.value}>
                                          {method.label}
                                        </SelectItem>
                                      ))}
                                    </SelectContent>
                                  </Select>
                                </div>
                                
                                <div className="grid grid-cols-2 gap-3">
                                  <div>
                                    <label className="text-xs font-medium text-muted-foreground">Agência</label>
                                    <Input
                                      value={editAgency}
                                      onChange={(e) => setEditAgency(e.target.value)}
                                      placeholder="0000"
                                      className="mt-1"
                                    />
                                  </div>
                                  <div>
                                    <label className="text-xs font-medium text-muted-foreground">Número da Conta</label>
                                    <Input
                                      value={editAccountNumber}
                                      onChange={(e) => setEditAccountNumber(e.target.value)}
                                      placeholder="00000-0"
                                      className="mt-1"
                                    />
                                  </div>
                                </div>
                              </div>
                            </div>
                            
                            <div className="border-t pt-3">
                              <h4 className="text-sm font-semibold mb-3">Comprovante</h4>
                              
                              {attachmentUrl && !selectedFile && (
                                <div className="space-y-2">
                                  <img
                                    src={attachmentUrl}
                                    alt="Comprovante atual"
                                    className="w-full h-48 object-cover rounded-lg border"
                                  />
                                  <div className="flex gap-2">
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      className="flex-1"
                                      onClick={() => window.open(attachmentUrl, '_blank')}
                                    >
                                      Visualizar
                                    </Button>
                                    <Button
                                      size="sm"
                                      variant="destructive"
                                      onClick={handleRemoveAttachment}
                                      disabled={isLoading}
                                    >
                                      Remover
                                    </Button>
                                  </div>
                                </div>
                              )}
                              
                              {!attachmentUrl && !selectedFile && (
                                <div>
                                  <Input
                                    type="file"
                                    accept="image/jpeg,image/png,image/jpg,image/webp,application/pdf"
                                    onChange={handleFileChange}
                                    className="cursor-pointer"
                                  />
                                  <p className="text-xs text-muted-foreground mt-1">
                                    JPG, PNG, WEBP ou PDF (máx. 5MB)
                                  </p>
                                </div>
                              )}
                              
                              {selectedFile && (
                                <div className="space-y-2">
                                  <div className="flex items-center gap-2 p-2 border rounded-lg">
                                    <span className="text-sm flex-1 truncate">{selectedFile.name}</span>
                                    <Button
                                      size="sm"
                                      variant="ghost"
                                      onClick={() => setSelectedFile(null)}
                                    >
                                      <X className="h-4 w-4" />
                                    </Button>
                                  </div>
                                  {selectedFile.type.startsWith('image/') && (
                                    <img
                                      src={URL.createObjectURL(selectedFile)}
                                      alt="Preview"
                                      className="w-full h-48 object-cover rounded-lg border"
                                    />
                                  )}
                                </div>
                              )}
                            </div>
                            
                            <div className="flex gap-2 pt-3 border-t">
                              <Button
                                variant="outline"
                                onClick={handleCancelEdit}
                                disabled={isLoading}
                                className="flex-1"
                              >
                                Cancelar
                              </Button>
                              <Button
                                onClick={handleUpdate}
                                disabled={isLoading || uploadingFile}
                                className="flex-1 gap-2"
                              >
                                {uploadingFile ? (
                                  "Enviando arquivo..."
                                ) : isLoading ? (
                                  "Salvando..."
                                ) : (
                                  <>
                                    <Save className="h-4 w-4" />
                                    Salvar
                                  </>
                                )}
                              </Button>
                            </div>
                          </div>
                        )}
                      </DialogContent>
                    </Dialog>
                    {transaction.status === "pendente" && (
                      <Button
                        size="sm"
                        onClick={() => onPayTransaction(transaction)}
                        className="gap-2 h-9"
                      >
                        <CreditCard className="h-4 w-4" />
                        <span className="hidden sm:inline">
                          {transaction.tipo === "receita" ? "Receber" : "Pagar"}
                        </span>
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => handleDelete(transaction.id)}
                      className="h-9 w-9 p-0"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </div>
            ));
  };

  return (
    <Card className="bg-card/40 backdrop-blur-sm border-border/50 shadow-xl rounded-2xl overflow-hidden">
      <CardHeader>
        <div className="flex items-center justify-between gap-4">
          <CardTitle className="text-base md:text-lg">Lançamentos</CardTitle>
          <div className="relative flex-1 max-w-xs">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Buscar em todos os meses..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-9 pr-9 h-10 bg-background/50 border-border/50 rounded-xl focus-visible:ring-primary/20"
            />
            {searchTerm && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setSearchTerm("")}
                className="absolute right-1 top-1/2 -translate-y-1/2 h-7 w-7 p-0"
              >
                <X className="h-3 w-3" />
              </Button>
            )}
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="grid w-full grid-cols-4 p-1.5 bg-muted/40 rounded-xl mb-4">
            <TabsTrigger value="todos" className="rounded-lg data-[state=active]:bg-background data-[state=active]:shadow-sm text-xs md:text-sm h-9">Todos</TabsTrigger>
            <TabsTrigger value="pendente" className="rounded-lg data-[state=active]:bg-background data-[state=active]:shadow-sm text-xs md:text-sm h-9">Pendentes</TabsTrigger>
            <TabsTrigger value="pago" className="rounded-lg data-[state=active]:bg-background data-[state=active]:shadow-sm text-xs md:text-sm h-9">Pagas</TabsTrigger>
            <TabsTrigger value="atrasado" className="rounded-lg data-[state=active]:bg-background data-[state=active]:shadow-sm text-xs md:text-sm h-9">Atrasadas</TabsTrigger>
          </TabsList>
          <TabsContent value="todos" className="space-y-4 mt-4">
            {renderTransactions(filterTransactions("todos"))}
          </TabsContent>
          <TabsContent value="pendente" className="space-y-4 mt-4">
            {renderTransactions(filterTransactions("pendente"))}
          </TabsContent>
          <TabsContent value="pago" className="space-y-4 mt-4">
            {renderTransactions(filterTransactions("pago"))}
          </TabsContent>
          <TabsContent value="atrasado" className="space-y-4 mt-4">
            {renderTransactions(filterTransactions("atrasado"))}
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
};