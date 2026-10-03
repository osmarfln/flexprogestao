import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { ArrowLeft, CalendarDays, Users, Package, ShoppingCart, Trash2, Plus, AlertTriangle, Pencil, X } from "lucide-react";
import { Footer } from "@/components/Footer";

const db = supabase as any;
const brl = (v: number) => Number(v || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

type Client = { id: string; monthly_fee: number; due_day: number; active: boolean; name: string; phone: string | null; email: string | null; document: string | null; address: string | null; notes: string | null };
type Product = { id: string; name: string; sku: string | null; price: number; stock: number; min_stock: number; unit: string };
type Appt = { id: string; title: string; start_at: string; status: string; notes: string | null; client_id: string | null };
type Charge = { id: string; client_id: string; reference_month: string; amount: number; due_date: string; status: string; paid_at: string | null; method: string | null };
type Sale = { id: string; sale_date: string; total: number; client_id: string | null; sale_items: { quantity: number; unit_price: number; product_id: string }[] };

export default function Gestao() {
  const navigate = useNavigate();
  const { user } = useAuth() as any;
  const [clients, setClients] = useState<Client[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [appts, setAppts] = useState<Appt[]>([]);
  const [sales, setSales] = useState<Sale[]>([]);
  const [charges, setCharges] = useState<Charge[]>([]);
  const [openClient, setOpenClient] = useState<string | null>(null);

  const load = async () => {
    const [c, p, a, s] = await Promise.all([
      db.from("clients").select("*").order("name"),
      db.from("products").select("*").order("name"),
      db.from("appointments").select("*").order("start_at"),
      db.from("sales").select("*, sale_items(quantity, unit_price, product_id)").order("created_at", { ascending: false }).limit(50),
    ]);
    // Gera automaticamente a mensalidade do mês atual para clientes ativos
    const now = new Date();
    const y = now.getFullYear(), m = now.getMonth();
    const ref = `${y}-${String(m + 1).padStart(2, "0")}-01`;
    const last = new Date(y, m + 1, 0).getDate();
    const toGen = (c.data || []).filter((x: Client) => x.active && Number(x.monthly_fee) > 0).map((x: Client) => ({
      user_id: user.id, client_id: x.id, reference_month: ref, amount: x.monthly_fee,
      due_date: `${y}-${String(m + 1).padStart(2, "0")}-${String(Math.min(x.due_day, last)).padStart(2, "0")}`,
    }));
    if (toGen.length) await db.from("client_charges").upsert(toGen, { onConflict: "client_id,reference_month", ignoreDuplicates: true });
    const ch = await db.from("client_charges").select("*").order("reference_month", { ascending: false });
    setCharges(ch.data || []);
    setClients(c.data || []); setProducts(p.data || []); setAppts(a.data || []); setSales(s.data || []);
  };
  useEffect(() => { if (user) load(); }, [user]);

  const clientName = (id: string | null) => clients.find((c) => c.id === id)?.name || "—";
  const productName = (id: string) => products.find((p) => p.id === id)?.name || "Produto";
  const lowStock = products.filter((p) => Number(p.stock) <= Number(p.min_stock));

  const del = async (table: string, id: string) => {
    if (!confirm("Confirmar exclusão?")) return;
    const { error } = await db.from(table).delete().eq("id", id);
    if (error) toast.error(error.message.includes("foreign key") ? "Item possui vendas vinculadas" : error.message);
    else { toast.success("Excluído"); load(); }
  };

  // ---------- forms ----------
  const emptyCf = { name: "", phone: "", email: "", document: "", address: "", notes: "", monthly_fee: "", due_day: "10" };
  const [cf, setCf] = useState(emptyCf);
  const [editingClient, setEditingClient] = useState<string | null>(null);
  const saveClient = async () => {
    if (!cf.name.trim()) return toast.error("Informe o nome");
    const payload = { ...cf, monthly_fee: Number(cf.monthly_fee.replace(",", ".")) || 0, due_day: Math.min(31, Math.max(1, Number(cf.due_day) || 10)) };
    const { error } = editingClient
      ? await db.from("clients").update(payload).eq("id", editingClient)
      : await db.from("clients").insert({ ...payload, user_id: user.id });
    if (error) return toast.error(error.message);
    toast.success(editingClient ? "Cliente atualizado" : "Cliente cadastrado"); setCf(emptyCf); setEditingClient(null); load();
  };
  const startEditClient = (c: Client) => {
    setEditingClient(c.id);
    setCf({
      name: c.name, phone: c.phone || "", email: c.email || "", document: c.document || "",
      address: c.address || "", notes: c.notes || "",
      monthly_fee: String(c.monthly_fee ?? ""), due_day: String(c.due_day ?? 10),
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const cancelEditClient = () => { setEditingClient(null); setCf(emptyCf); };
  const payCharge = async (ch: Charge, paid: boolean) => {
    const method = paid ? (prompt("Forma de pagamento (Pix, Dinheiro, Cartão...):", "Pix") || "Pix") : null;
    const today = new Date().toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
    const { error } = await db.from("client_charges").update({ status: paid ? "pago" : "pendente", paid_at: paid ? today : null, method }).eq("id", ch.id);
    if (error) toast.error(error.message); else { toast.success(paid ? "Pagamento registrado" : "Pagamento desfeito"); load(); }
  };

  const [pf, setPf] = useState({ name: "", sku: "", price: "", stock: "", min_stock: "", unit: "un" });
  const saveProduct = async () => {
    if (!pf.name.trim()) return toast.error("Informe o nome");
    const { error } = await db.from("products").insert({
      user_id: user.id, name: pf.name, sku: pf.sku || null, unit: pf.unit || "un",
      price: Number(pf.price) || 0, stock: Number(pf.stock) || 0, min_stock: Number(pf.min_stock) || 0,
    });
    if (error) return toast.error(error.message);
    toast.success("Produto cadastrado"); setPf({ name: "", sku: "", price: "", stock: "", min_stock: "", unit: "un" }); load();
  };
  const addStock = async (p: Product) => {
    const v = prompt(`Entrada de estoque para ${p.name} (quantidade):`);
    const q = Number(v?.replace(",", "."));
    if (!q) return;
    const { error } = await db.from("products").update({ stock: Number(p.stock) + q }).eq("id", p.id);
    if (error) toast.error(error.message); else { toast.success("Estoque atualizado"); load(); }
  };

  const [af, setAf] = useState({ title: "", date: "", time: "", client_id: "", notes: "" });
  const saveAppt = async () => {
    if (!af.title || !af.date || !af.time) return toast.error("Preencha título, data e hora");
    const { error } = await db.from("appointments").insert({
      user_id: user.id, title: af.title, notes: af.notes || null, client_id: af.client_id || null,
      start_at: new Date(`${af.date}T${af.time}:00`).toISOString(),
    });
    if (error) return toast.error(error.message);
    toast.success("Compromisso agendado"); setAf({ title: "", date: "", time: "", client_id: "", notes: "" }); load();
  };
  const setApptStatus = async (id: string, status: string) => {
    await db.from("appointments").update({ status }).eq("id", id); load();
  };

  const [saleClient, setSaleClient] = useState("");
  const [items, setItems] = useState<{ product_id: string; quantity: string; unit_price: string }[]>([]);
  const [pick, setPick] = useState({ product_id: "", quantity: "1" });
  const addItem = () => {
    const p = products.find((x) => x.id === pick.product_id);
    if (!p) return toast.error("Escolha um produto");
    setItems([...items, { product_id: p.id, quantity: pick.quantity, unit_price: String(p.price) }]);
    setPick({ product_id: "", quantity: "1" });
  };
  const saleTotal = items.reduce((s, i) => s + Number(i.quantity) * Number(i.unit_price), 0);
  const saveSale = async () => {
    if (!items.length) return toast.error("Adicione produtos");
    for (const i of items) {
      const p = products.find((x) => x.id === i.product_id)!;
      const need = items.filter((x) => x.product_id === i.product_id).reduce((s, x) => s + Number(x.quantity), 0);
      if (need > Number(p.stock)) return toast.error(`Estoque insuficiente: ${p.name} (disponível ${p.stock})`);
    }
    const { data: sale, error } = await db.from("sales").insert({ user_id: user.id, client_id: saleClient || null }).select().single();
    if (error) return toast.error(error.message);
    const { error: e2 } = await db.from("sale_items").insert(items.map((i) => ({
      user_id: user.id, sale_id: sale.id, product_id: i.product_id, quantity: Number(i.quantity), unit_price: Number(i.unit_price),
    })));
    if (e2) { await db.from("sales").delete().eq("id", sale.id); return toast.error(e2.message); }
    toast.success("Venda registrada — estoque baixado automaticamente");
    setItems([]); setSaleClient(""); load();
  };

  const upcoming = useMemo(() => appts.filter((a) => a.status === "agendado"), [appts]);

  return (
    <div className="min-h-screen bg-background">
      <div className="container mx-auto px-3 sm:px-6 py-4 pb-28 space-y-4">
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="icon" onClick={() => navigate("/")}><ArrowLeft className="h-5 w-5" /></Button>
          <h1 className="text-xl sm:text-2xl font-bold">Agenda, Clientes e Estoque</h1>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <Stat icon={CalendarDays} label="Compromissos" value={upcoming.length} />
          <Stat icon={Users} label="Clientes" value={clients.length} />
          <Stat icon={Package} label="Produtos" value={products.length} />
          <Stat icon={AlertTriangle} label="Estoque baixo" value={lowStock.length} alert={lowStock.length > 0} />
        </div>

        {lowStock.length > 0 && (
          <Card className="border-destructive/50">
            <CardContent className="p-3 text-sm flex flex-wrap gap-2 items-center">
              <AlertTriangle className="h-4 w-4 text-destructive" />
              <span className="font-medium">Repor estoque:</span>
              {lowStock.map((p) => <Badge key={p.id} variant="destructive">{p.name}: {p.stock} {p.unit}</Badge>)}
            </CardContent>
          </Card>
        )}

        <Tabs defaultValue="agenda">
          <TabsList className="grid grid-cols-4 w-full">
            <TabsTrigger value="agenda" className="text-xs sm:text-sm">Agenda</TabsTrigger>
            <TabsTrigger value="clientes" className="text-xs sm:text-sm">Clientes</TabsTrigger>
            <TabsTrigger value="produtos" className="text-xs sm:text-sm">Estoque</TabsTrigger>
            <TabsTrigger value="vendas" className="text-xs sm:text-sm">Vendas</TabsTrigger>
          </TabsList>

          <TabsContent value="agenda" className="space-y-4">
            <Card><CardHeader><CardTitle className="text-base">Novo compromisso</CardTitle></CardHeader>
              <CardContent className="grid sm:grid-cols-2 gap-3">
                <F label="Título"><Input value={af.title} onChange={(e) => setAf({ ...af, title: e.target.value })} /></F>
                <F label="Cliente"><ClientSelect clients={clients} value={af.client_id} onChange={(v) => setAf({ ...af, client_id: v })} /></F>
                <F label="Data"><Input type="date" value={af.date} onChange={(e) => setAf({ ...af, date: e.target.value })} /></F>
                <F label="Hora"><Input type="time" value={af.time} onChange={(e) => setAf({ ...af, time: e.target.value })} /></F>
                <F label="Observações" className="sm:col-span-2"><Textarea value={af.notes} onChange={(e) => setAf({ ...af, notes: e.target.value })} /></F>
                <Button onClick={saveAppt} className="sm:col-span-2"><Plus className="h-4 w-4 mr-1" />Agendar</Button>
              </CardContent></Card>
            <div className="space-y-2">
              {appts.length === 0 && <p className="text-sm text-muted-foreground">Nenhum compromisso.</p>}
              {appts.map((a) => (
                <Card key={a.id}><CardContent className="p-3 flex flex-wrap items-center gap-2 justify-between">
                  <div className="min-w-0">
                    <p className="font-medium break-words">{a.title}</p>
                    <p className="text-xs text-muted-foreground">
                      {new Date(a.start_at).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" })} · {clientName(a.client_id)}
                    </p>
                    {a.notes && <p className="text-xs text-muted-foreground">{a.notes}</p>}
                  </div>
                  <div className="flex items-center gap-2">
                    <Select value={a.status} onValueChange={(v) => setApptStatus(a.id, v)}>
                      <SelectTrigger className="h-8 w-32 text-xs"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="agendado">Agendado</SelectItem>
                        <SelectItem value="concluido">Concluído</SelectItem>
                        <SelectItem value="cancelado">Cancelado</SelectItem>
                      </SelectContent>
                    </Select>
                    <Button size="icon" variant="ghost" onClick={() => del("appointments", a.id)}><Trash2 className="h-4 w-4" /></Button>
                  </div>
                </CardContent></Card>
              ))}
            </div>
          </TabsContent>

          <TabsContent value="clientes" className="space-y-4">
            <Card><CardHeader><CardTitle className="text-base">{editingClient ? "Editar cliente" : "Novo cliente"}</CardTitle></CardHeader>
              <CardContent className="grid sm:grid-cols-2 gap-3">
                <F label="Nome"><Input value={cf.name} onChange={(e) => setCf({ ...cf, name: e.target.value })} /></F>
                <F label="Telefone"><Input value={cf.phone} onChange={(e) => setCf({ ...cf, phone: e.target.value })} /></F>
                <F label="E-mail"><Input value={cf.email} onChange={(e) => setCf({ ...cf, email: e.target.value })} /></F>
                <F label="CPF/CNPJ"><Input value={cf.document} onChange={(e) => setCf({ ...cf, document: e.target.value })} /></F>
                <F label="Valor da mensalidade (R$)"><Input type="number" value={cf.monthly_fee} onChange={(e) => setCf({ ...cf, monthly_fee: e.target.value })} /></F>
                <F label="Dia de vencimento"><Input type="number" min={1} max={31} value={cf.due_day} onChange={(e) => setCf({ ...cf, due_day: e.target.value })} /></F>
                <F label="Endereço" className="sm:col-span-2"><Input value={cf.address} onChange={(e) => setCf({ ...cf, address: e.target.value })} /></F>
                <div className="sm:col-span-2 flex gap-2">
                  <Button onClick={saveClient} className="flex-1">{editingClient ? <><Pencil className="h-4 w-4 mr-1" />Salvar alterações</> : <><Plus className="h-4 w-4 mr-1" />Cadastrar</>}</Button>
                  {editingClient && <Button variant="outline" onClick={cancelEditClient}><X className="h-4 w-4 mr-1" />Cancelar</Button>}
                </div>
              </CardContent></Card>
            {clients.map((c) => {
              const cs = sales.filter((s) => s.client_id === c.id);
              const cc = charges.filter((x) => x.client_id === c.id);
              const today = new Date().toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
              const late = cc.filter((x) => x.status !== "pago" && x.due_date < today).length;
              return (
                <Card key={c.id}><CardContent className="p-3 space-y-2">
                  <div className="flex justify-between gap-2">
                  <div className="min-w-0 text-sm cursor-pointer" onClick={() => setOpenClient(openClient === c.id ? null : c.id)}>
                    <p className="font-medium flex flex-wrap items-center gap-2">{c.name}
                      {Number(c.monthly_fee) > 0 && <Badge variant="secondary">{brl(c.monthly_fee)} · dia {c.due_day}</Badge>}
                      {late > 0 && <Badge variant="destructive">{late} atrasada(s)</Badge>}
                    </p>
                    <p className="text-xs text-muted-foreground break-words">{[c.phone, c.email, c.document].filter(Boolean).join(" · ")}</p>
                    <p className="text-xs text-muted-foreground">{cs.length} compra(s) · {brl(cs.reduce((s, x) => s + Number(x.total), 0))}</p>
                  </div>
                  <div className="flex items-center gap-1">
                    <Button size="icon" variant="ghost" title="Editar cliente" onClick={() => startEditClient(c)}><Pencil className="h-4 w-4" /></Button>
                    <Button size="icon" variant="ghost" onClick={() => del("clients", c.id)}><Trash2 className="h-4 w-4" /></Button>
                  </div>
                  </div>
                  <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => setOpenClient(openClient === c.id ? null : c.id)}>
                    {openClient === c.id ? "Ocultar histórico" : `Histórico de mensalidades (${cc.length})`}
                  </Button>
                  {openClient === c.id && (
                    <div className="space-y-1">
                      {cc.length === 0 && <p className="text-xs text-muted-foreground">Sem mensalidades. Defina um valor de mensalidade.</p>}
                      {cc.map((x) => {
                        const isLate = x.status !== "pago" && x.due_date < today;
                        return (
                          <div key={x.id} className="flex flex-wrap justify-between items-center gap-2 text-xs border-b border-border py-1">
                            <span>{x.reference_month.slice(5, 7)}/{x.reference_month.slice(0, 4)} · vence {x.due_date.split("-").reverse().join("/")} · {brl(x.amount)}</span>
                            <span className="flex items-center gap-2">
                              <Badge variant={x.status === "pago" ? "default" : isLate ? "destructive" : "secondary"}>
                                {x.status === "pago" ? `Pago ${x.paid_at?.split("-").reverse().join("/")} · ${x.method}` : isLate ? "Atrasado" : "Pendente"}
                              </Badge>
                              <Button size="sm" variant="outline" className="h-6 text-xs" onClick={() => payCharge(x, x.status !== "pago")}>
                                {x.status === "pago" ? "Desfazer" : "Marcar pago"}
                              </Button>
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </CardContent></Card>
              );
            })}
          </TabsContent>

          <TabsContent value="produtos" className="space-y-4">
            <Card><CardHeader><CardTitle className="text-base">Novo produto</CardTitle></CardHeader>
              <CardContent className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <F label="Nome" className="col-span-2 sm:col-span-1"><Input value={pf.name} onChange={(e) => setPf({ ...pf, name: e.target.value })} /></F>
                <F label="Código"><Input value={pf.sku} onChange={(e) => setPf({ ...pf, sku: e.target.value })} /></F>
                <F label="Unidade"><Input value={pf.unit} onChange={(e) => setPf({ ...pf, unit: e.target.value })} /></F>
                <F label="Preço (R$)"><Input type="number" value={pf.price} onChange={(e) => setPf({ ...pf, price: e.target.value })} /></F>
                <F label="Estoque inicial"><Input type="number" value={pf.stock} onChange={(e) => setPf({ ...pf, stock: e.target.value })} /></F>
                <F label="Estoque mínimo"><Input type="number" value={pf.min_stock} onChange={(e) => setPf({ ...pf, min_stock: e.target.value })} /></F>
                <Button onClick={saveProduct} className="col-span-2 sm:col-span-3"><Plus className="h-4 w-4 mr-1" />Cadastrar</Button>
              </CardContent></Card>
            {products.map((p) => {
              const low = Number(p.stock) <= Number(p.min_stock);
              return (
                <Card key={p.id} className={low ? "border-destructive/50" : ""}><CardContent className="p-3 flex flex-wrap justify-between items-center gap-2">
                  <div className="text-sm min-w-0">
                    <p className="font-medium">{p.name} {p.sku && <span className="text-xs text-muted-foreground">({p.sku})</span>}</p>
                    <p className="text-xs text-muted-foreground">{brl(p.price)} · mínimo {p.min_stock} {p.unit}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant={low ? "destructive" : "secondary"}>{p.stock} {p.unit}</Badge>
                    <Button size="sm" variant="outline" onClick={() => addStock(p)}>+ Entrada</Button>
                    <Button size="icon" variant="ghost" onClick={() => del("products", p.id)}><Trash2 className="h-4 w-4" /></Button>
                  </div>
                </CardContent></Card>
              );
            })}
          </TabsContent>

          <TabsContent value="vendas" className="space-y-4">
            <Card><CardHeader><CardTitle className="text-base flex items-center gap-2"><ShoppingCart className="h-4 w-4" />Registrar venda</CardTitle></CardHeader>
              <CardContent className="space-y-3">
                <F label="Cliente"><ClientSelect clients={clients} value={saleClient} onChange={setSaleClient} /></F>
                <div className="flex gap-2 items-end">
                  <F label="Produto" className="flex-1">
                    <Select value={pick.product_id} onValueChange={(v) => setPick({ ...pick, product_id: v })}>
                      <SelectTrigger><SelectValue placeholder="Escolha" /></SelectTrigger>
                      <SelectContent>{products.map((p) => <SelectItem key={p.id} value={p.id}>{p.name} ({p.stock} {p.unit})</SelectItem>)}</SelectContent>
                    </Select>
                  </F>
                  <F label="Qtd" className="w-20"><Input type="number" value={pick.quantity} onChange={(e) => setPick({ ...pick, quantity: e.target.value })} /></F>
                  <Button onClick={addItem} size="icon"><Plus className="h-4 w-4" /></Button>
                </div>
                {items.map((i, idx) => (
                  <div key={idx} className="flex justify-between text-sm border-b border-border py-1">
                    <span>{i.quantity}x {productName(i.product_id)}</span>
                    <span className="flex items-center gap-2">{brl(Number(i.quantity) * Number(i.unit_price))}
                      <Button size="icon" variant="ghost" className="h-6 w-6" onClick={() => setItems(items.filter((_, k) => k !== idx))}><Trash2 className="h-3 w-3" /></Button>
                    </span>
                  </div>
                ))}
                <div className="flex justify-between font-semibold"><span>Total</span><span>{brl(saleTotal)}</span></div>
                <Button onClick={saveSale} className="w-full">Finalizar venda</Button>
              </CardContent></Card>
            {sales.map((s) => (
              <Card key={s.id}><CardContent className="p-3 flex justify-between gap-2 text-sm">
                <div className="min-w-0">
                  <p className="font-medium">{clientName(s.client_id)} · {s.sale_date.split("-").reverse().join("/")}</p>
                  <p className="text-xs text-muted-foreground break-words">{s.sale_items.map((i) => `${i.quantity}x ${productName(i.product_id)}`).join(", ")}</p>
                </div>
                <div className="flex items-center gap-1">
                  <span className="font-semibold">{brl(s.total)}</span>
                  <Button size="icon" variant="ghost" title="Excluir e devolver ao estoque" onClick={() => del("sales", s.id)}><Trash2 className="h-4 w-4" /></Button>
                </div>
              </CardContent></Card>
            ))}
          </TabsContent>
        </Tabs>
      </div>
      <Footer />
    </div>
  );
}

const F = ({ label, children, className = "" }: { label: string; children: React.ReactNode; className?: string }) => (
  <div className={`space-y-1 ${className}`}><Label className="text-xs">{label}</Label>{children}</div>
);

const ClientSelect = ({ clients, value, onChange }: { clients: Client[]; value: string; onChange: (v: string) => void }) => (
  <Select value={value || "none"} onValueChange={(v) => onChange(v === "none" ? "" : v)}>
    <SelectTrigger><SelectValue placeholder="Sem cliente" /></SelectTrigger>
    <SelectContent>
      <SelectItem value="none">Sem cliente</SelectItem>
      {clients.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
    </SelectContent>
  </Select>
);

const Stat = ({ icon: Icon, label, value, alert }: { icon: any; label: string; value: number; alert?: boolean }) => (
  <Card className={alert ? "border-destructive/50" : ""}><CardContent className="p-3 flex items-center gap-3">
    <Icon className={`h-6 w-6 ${alert ? "text-destructive" : "text-primary"}`} />
    <div><p className="text-xs text-muted-foreground">{label}</p><p className="text-lg font-bold">{value}</p></div>
  </CardContent></Card>
);
