import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ArrowLeft, Calculator, TrendingUp, Loader2, RefreshCw } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Footer } from "@/components/Footer";

interface CurrencyRates {
  USD: number;
  EUR: number;
  GBP: number;
  JPY: number;
  BTC: number;
}

const FinancialCenter = () => {
  const navigate = useNavigate();
  const [rates, setRates] = useState<CurrencyRates | null>(null);
  const [isLoadingRates, setIsLoadingRates] = useState(true);
  const [lastUpdate, setLastUpdate] = useState<string>("");

  // Calculator states
  const [calcDisplay, setCalcDisplay] = useState("0");
  const [calcPrevValue, setCalcPrevValue] = useState<number | null>(null);
  const [calcOperation, setCalcOperation] = useState<string | null>(null);

  // Converter states
  const [amount, setAmount] = useState("1");
  const [fromCurrency, setFromCurrency] = useState("USD");
  const [toCurrency, setToCurrency] = useState("BRL");
  const [convertedValue, setConvertedValue] = useState<number | null>(null);

  useEffect(() => {
    loadCurrencyRates();
  }, []);

  useEffect(() => {
    if (rates && amount) {
      convertCurrency();
    }
  }, [amount, fromCurrency, toCurrency, rates]);

  const loadCurrencyRates = async () => {
    setIsLoadingRates(true);
    try {
      console.log("📞 Chamando currency-rates edge function...");
      
      const { data, error } = await supabase.functions.invoke("currency-rates");
      
      console.log("📥 Resposta recebida:", { data, error });
      
      if (error) {
        console.error("❌ Erro da edge function:", error);
        
        // Treat specific errors
        if (error.message?.includes("429")) {
          toast.error("Limite de requisições excedido. Tente novamente mais tarde.");
        } else if (error.message?.includes("402")) {
          toast.error("Créditos insuficientes para buscar cotações.");
        } else {
          toast.error(`Erro ao carregar cotações: ${error.message}`);
        }
        return;
      }
      
      if (!data?.rates) {
        console.error("❌ Resposta sem dados de cotação:", data);
        toast.error("Resposta inválida do servidor");
        return;
      }
      
      console.log("✅ Cotações carregadas:", data.rates);
      setRates(data.rates);
      setLastUpdate(new Date(data.timestamp).toLocaleString('pt-BR'));
      toast.success("Cotações atualizadas com sucesso!");
      
    } catch (error: any) {
      console.error("💥 Erro inesperado:", error);
      toast.error("Erro ao carregar cotações");
    } finally {
      setIsLoadingRates(false);
    }
  };

  const convertCurrency = () => {
    if (!rates || !amount) return;

    const amountNum = parseFloat(amount);
    if (isNaN(amountNum)) return;

    let result = amountNum;

    // Convert from source currency to BRL
    if (fromCurrency !== "BRL") {
      result = result * rates[fromCurrency as keyof CurrencyRates];
    }

    // Convert from BRL to target currency
    if (toCurrency !== "BRL") {
      result = result / rates[toCurrency as keyof CurrencyRates];
    }

    setConvertedValue(result);
  };

  // Calculator functions
  const handleCalcNumber = (num: string) => {
    if (calcDisplay === "0") {
      setCalcDisplay(num);
    } else {
      setCalcDisplay(calcDisplay + num);
    }
  };

  const handleCalcOperation = (op: string) => {
    setCalcPrevValue(parseFloat(calcDisplay));
    setCalcOperation(op);
    setCalcDisplay("0");
  };

  const handleCalcEquals = () => {
    if (calcPrevValue === null || calcOperation === null) return;

    const current = parseFloat(calcDisplay);
    let result = 0;

    switch (calcOperation) {
      case "+":
        result = calcPrevValue + current;
        break;
      case "-":
        result = calcPrevValue - current;
        break;
      case "×":
        result = calcPrevValue * current;
        break;
      case "÷":
        result = calcPrevValue / current;
        break;
    }

    setCalcDisplay(result.toString());
    setCalcPrevValue(null);
    setCalcOperation(null);
  };

  const handleCalcClear = () => {
    setCalcDisplay("0");
    setCalcPrevValue(null);
    setCalcOperation(null);
  };

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <header className="border-b border-border bg-card sticky top-0 z-40">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center gap-4">
            <Button onClick={() => navigate("/")} variant="ghost" size="sm">
              <ArrowLeft className="h-4 w-4 mr-2" />
              Voltar
            </Button>
            <div>
              <h1 className="text-2xl font-bold text-foreground">Centro Financeiro</h1>
              <p className="text-sm text-muted-foreground">Calculadora e conversão de moedas</p>
            </div>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8 space-y-8 flex-1">
        {/* Currency Rates */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <TrendingUp className="h-5 w-5" />
                  Cotações do Dia
                </CardTitle>
                <CardDescription>
                  {lastUpdate ? `Última atualização: ${lastUpdate}` : "Carregando..."}
                </CardDescription>
              </div>
              <Button onClick={loadCurrencyRates} disabled={isLoadingRates} size="sm" variant="outline">
                <RefreshCw className={`h-4 w-4 mr-2 ${isLoadingRates ? "animate-spin" : ""}`} />
                Atualizar
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            {isLoadingRates ? (
              <div className="flex justify-center py-8">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
              </div>
            ) : rates ? (
              <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
                <div className="p-4 border rounded-lg">
                  <p className="text-sm text-muted-foreground">USD (Dólar)</p>
                  <p className="text-2xl font-bold">R$ {rates.USD.toFixed(2)}</p>
                </div>
                <div className="p-4 border rounded-lg">
                  <p className="text-sm text-muted-foreground">EUR (Euro)</p>
                  <p className="text-2xl font-bold">R$ {rates.EUR.toFixed(2)}</p>
                </div>
                <div className="p-4 border rounded-lg">
                  <p className="text-sm text-muted-foreground">GBP (Libra)</p>
                  <p className="text-2xl font-bold">R$ {rates.GBP.toFixed(2)}</p>
                </div>
                <div className="p-4 border rounded-lg">
                  <p className="text-sm text-muted-foreground">JPY (Iene)</p>
                  <p className="text-2xl font-bold">R$ {rates.JPY.toFixed(4)}</p>
                </div>
                <div className="p-4 border rounded-lg">
                  <p className="text-sm text-muted-foreground">BTC (Bitcoin)</p>
                  <p className="text-2xl font-bold">R$ {rates.BTC.toLocaleString('pt-BR')}</p>
                </div>
              </div>
            ) : null}
          </CardContent>
        </Card>

        <div className="grid md:grid-cols-2 gap-8">
          {/* Calculator */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Calculator className="h-5 w-5" />
                Calculadora
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="bg-muted p-4 rounded-lg text-right text-3xl font-bold min-h-[60px] flex items-center justify-end">
                  {calcDisplay}
                </div>
                <div className="grid grid-cols-4 gap-2">
                  {["7", "8", "9", "÷"].map((btn) => (
                    <Button
                      key={btn}
                      onClick={() => ["÷", "×", "-", "+"].includes(btn) ? handleCalcOperation(btn) : handleCalcNumber(btn)}
                      variant={["÷", "×", "-", "+"].includes(btn) ? "secondary" : "outline"}
                    >
                      {btn}
                    </Button>
                  ))}
                  {["4", "5", "6", "×"].map((btn) => (
                    <Button
                      key={btn}
                      onClick={() => ["÷", "×", "-", "+"].includes(btn) ? handleCalcOperation(btn) : handleCalcNumber(btn)}
                      variant={["÷", "×", "-", "+"].includes(btn) ? "secondary" : "outline"}
                    >
                      {btn}
                    </Button>
                  ))}
                  {["1", "2", "3", "-"].map((btn) => (
                    <Button
                      key={btn}
                      onClick={() => ["÷", "×", "-", "+"].includes(btn) ? handleCalcOperation(btn) : handleCalcNumber(btn)}
                      variant={["÷", "×", "-", "+"].includes(btn) ? "secondary" : "outline"}
                    >
                      {btn}
                    </Button>
                  ))}
                  <Button onClick={handleCalcClear} variant="destructive">C</Button>
                  <Button onClick={() => handleCalcNumber("0")} variant="outline">0</Button>
                  <Button onClick={handleCalcEquals} variant="default">=</Button>
                  <Button onClick={() => handleCalcOperation("+")} variant="secondary">+</Button>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Currency Converter */}
          <Card>
            <CardHeader>
              <CardTitle>Conversor de Moedas</CardTitle>
              <CardDescription>Dados em tempo real (ECB + CoinGecko)</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div>
                  <Label>Valor</Label>
                  <Input
                    type="number"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="Digite o valor"
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label>De</Label>
                    <Select value={fromCurrency} onValueChange={setFromCurrency}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="BRL">BRL (Real)</SelectItem>
                        <SelectItem value="USD">USD (Dólar)</SelectItem>
                        <SelectItem value="EUR">EUR (Euro)</SelectItem>
                        <SelectItem value="GBP">GBP (Libra)</SelectItem>
                        <SelectItem value="JPY">JPY (Iene)</SelectItem>
                        <SelectItem value="BTC">BTC (Bitcoin)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label>Para</Label>
                    <Select value={toCurrency} onValueChange={setToCurrency}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="BRL">BRL (Real)</SelectItem>
                        <SelectItem value="USD">USD (Dólar)</SelectItem>
                        <SelectItem value="EUR">EUR (Euro)</SelectItem>
                        <SelectItem value="GBP">GBP (Libra)</SelectItem>
                        <SelectItem value="JPY">JPY (Iene)</SelectItem>
                        <SelectItem value="BTC">BTC (Bitcoin)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                {convertedValue !== null && (
                  <div className="bg-primary/10 p-4 rounded-lg text-center">
                    <p className="text-sm text-muted-foreground">Resultado</p>
                    <p className="text-3xl font-bold text-primary">
                      {convertedValue.toLocaleString('pt-BR', {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: toCurrency === 'BTC' ? 8 : 2
                      })}
                    </p>
                    <p className="text-sm text-muted-foreground mt-1">{toCurrency}</p>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      </main>
      <Footer />
    </div>
  );
};

export default FinancialCenter;
