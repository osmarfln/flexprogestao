
# Simulador de Carteira de Investimentos + Alertas 24h

## O que será construído

### 1. Simulador de Carteira (nova página `/simulador`)
Um ambiente educativo onde o usuário monta carteiras virtuais, faz aportes, acompanha valorização diária **com preços reais** e vê a projeção de rentabilidade líquida já descontada de impostos.

**Funcionalidades:**
- Criar múltiplas carteiras (ex: "Conservadora", "Ações BR", "Cripto")
- Adicionar ativos: Ações B3 (PETR4, VALE3, ITUB4…), FIIs (HGLG11, MXRF11…), ETFs (BOVA11, IVVB11…), Criptomoedas (BTC, ETH, SOL…) e Renda Fixa manual (CDB, Tesouro)
- Registrar **aportes** (data, quantidade, preço de compra) — histórico completo
- Cotação **em tempo real** via Yahoo Finance / CoinGecko (mesma edge function já existente)
- Cálculo automático:
  - Valor investido total, valor atual, lucro/prejuízo bruto e %
  - **Rentabilidade líquida** com tributação brasileira aplicada:
    - Ações: 15% sobre lucro (isento até R$20k/mês em vendas)
    - Day-trade: 20%
    - FIIs: 20% sobre ganho de capital (dividendos isentos)
    - Cripto: 15% (isento até R$35k/mês em vendas)
    - Renda Fixa: tabela regressiva IR (22,5% → 15%)
- Gráfico de evolução patrimonial (área) + gráfico de composição (pizza por tipo/ativo)
- Projeção futura: simular quanto renderá em 1, 3, 5, 10 anos mantendo a rentabilidade média
- Comparativo com benchmarks: CDI, Ibovespa, IPCA

### 2. Alertas Automáticos de Variação 24h
Sistema que dispara notificação sempre que um ativo da carteira (ou monitorado) varia acima do limite definido em 24h.

- Configuração global de threshold por tipo (ex: Ações ±5%, FIIs ±3%, Cripto ±10%)
- Verificação a cada refresh do Centro Financeiro e Simulador
- Notificação vai para o sino existente (`NotificationsBell`) — reaproveita `financial_notifications`
- Toast em tempo real via canal Supabase já configurado
- Anti-spam: 1 alerta por ativo a cada 12h

## Detalhes técnicos

**Banco (nova migration):**
- `portfolios` (name, description, user_id)
- `portfolio_assets` (portfolio_id, symbol, asset_type: acao/fii/etf/cripto/renda_fixa, name)
- `portfolio_contributions` (asset_id, quantity, price, date, type: compra/venda)
- Reaproveita `financial_notifications` e `price_alerts` existentes
- Amplia `price_alerts` com coluna `variation_type` = `24h` (default) ou `intraday`

**Frontend:**
- `src/pages/PortfolioSimulator.tsx` — página principal com abas (Carteiras / Aportes / Análise / Projeção)
- `src/components/portfolio/PortfolioCard.tsx`, `AddAssetDialog.tsx`, `AddContributionDialog.tsx`, `PortfolioChart.tsx`, `ProjectionSimulator.tsx`
- `src/utils/taxCalculator.ts` — regras de IR brasileiras
- Nova rota protegida no `App.tsx` + item no menu do Dashboard

**Edge function:**
- Reaproveita `currency-rates` (já traz preços reais de ações, FIIs, ETFs e cripto)

**Design:**
- Mantém tema Dark Elegance existente, cards com glow, sparklines
- Sem dados mockados — 100% preços reais

## Arquivos que serão criados/alterados

**Novos:**
- `src/pages/PortfolioSimulator.tsx`
- `src/components/portfolio/PortfolioCard.tsx`
- `src/components/portfolio/AddAssetDialog.tsx`
- `src/components/portfolio/AddContributionDialog.tsx`
- `src/components/portfolio/PortfolioEvolutionChart.tsx`
- `src/components/portfolio/PortfolioComposition.tsx`
- `src/components/portfolio/ProjectionSimulator.tsx`
- `src/utils/taxCalculator.ts`
- Migration: tabelas `portfolios`, `portfolio_assets`, `portfolio_contributions`

**Editados:**
- `src/App.tsx` — nova rota `/simulador`
- `src/components/dashboard/DashboardHeader.tsx` — link do menu
- `src/pages/FinancialCenter.tsx` — dispara verificação 24h dos ativos da carteira

Aprova para eu implementar?
