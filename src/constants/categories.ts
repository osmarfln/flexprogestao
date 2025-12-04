export const INCOME_CATEGORIES = [
  "Aluguel",
  "Salário",
  "Serviços",
  "Investimentos",
  "Freelance",
] as const;

export const EXPENSE_CATEGORIES = [
  "Alimentação",
  "Transporte",
  "Saúde",
  "Lazer",
  "Compras",
  "Serviços",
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
  "Aluguel",
  "Outros",
] as const;

// Legacy - mantém compatibilidade
export const TRANSACTION_CATEGORIES = [
  ...INCOME_CATEGORIES,
  ...EXPENSE_CATEGORIES.filter(c => !INCOME_CATEGORIES.includes(c as any)),
] as const;
