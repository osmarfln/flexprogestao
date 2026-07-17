// Regras de tributação brasileira (educativas — não substituem contador)
export type AssetType = "acao" | "fii" | "etf" | "cripto" | "renda_fixa";

export interface TaxResult {
  grossProfit: number;
  taxRate: number;
  taxAmount: number;
  netProfit: number;
  note: string;
}

/**
 * Calcula IR estimado sobre o lucro de uma posição
 * @param assetType tipo do ativo
 * @param grossProfit lucro bruto (valorAtual - valorInvestido)
 * @param monthlySalesVolume volume de vendas do mês (para isenção)
 */
export function calculateTax(
  assetType: AssetType,
  grossProfit: number,
  monthlySalesVolume: number = 0,
): TaxResult {
  if (grossProfit <= 0) {
    return {
      grossProfit,
      taxRate: 0,
      taxAmount: 0,
      netProfit: grossProfit,
      note: "Prejuízo — sem IR devido. Pode ser compensado em lucros futuros.",
    };
  }

  let rate = 0;
  let note = "";

  switch (assetType) {
    case "acao":
      if (monthlySalesVolume <= 20000) {
        rate = 0;
        note = "Isento — vendas mensais até R$ 20.000 são livres de IR.";
      } else {
        rate = 0.15;
        note = "15% sobre o lucro (operação comum acima de R$ 20k/mês).";
      }
      break;
    case "etf":
      rate = 0.15;
      note = "15% sobre o lucro (ETFs de renda variável não têm isenção).";
      break;
    case "fii":
      rate = 0.20;
      note = "20% sobre ganho de capital. Dividendos mensais são isentos.";
      break;
    case "cripto":
      if (monthlySalesVolume <= 35000) {
        rate = 0;
        note = "Isento — vendas mensais até R$ 35.000 em cripto.";
      } else {
        rate = 0.15;
        note = "15% sobre o lucro (faixa inicial acima de R$ 35k/mês).";
      }
      break;
    case "renda_fixa":
      rate = 0.15;
      note = "Alíquota de longo prazo (>720 dias). Curto prazo pode chegar a 22,5%.";
      break;
  }

  const taxAmount = grossProfit * rate;
  return {
    grossProfit,
    taxRate: rate,
    taxAmount,
    netProfit: grossProfit - taxAmount,
    note,
  };
}

/** Projeta valor futuro com aportes mensais e juros compostos */
export function projectGrowth(
  initial: number,
  monthlyContribution: number,
  annualRate: number,
  years: number,
): { year: number; value: number; contributed: number; profit: number }[] {
  const monthlyRate = Math.pow(1 + annualRate, 1 / 12) - 1;
  const result = [];
  let value = initial;
  let contributed = initial;
  for (let m = 1; m <= years * 12; m++) {
    value = value * (1 + monthlyRate) + monthlyContribution;
    contributed += monthlyContribution;
    if (m % 12 === 0) {
      result.push({
        year: m / 12,
        value,
        contributed,
        profit: value - contributed,
      });
    }
  }
  return result;
}
