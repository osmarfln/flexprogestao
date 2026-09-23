# Flex Pro Gestão

Criar um SaaS Web de gestão financeira através desse código PRD totalmente em Português Documento de Requisitos do Produto (PRD)

Produto: Flex Pro - Gestão Financeira
Versão: 3.3 (AI Audit & Management Update)
Status: Em Desenvolvimento / Beta
Plataforma: Web (React Single File App)

1. Visão Geral do Produto

O Flex Pro é uma aplicação de gestão financeira voltada para pequenas empresas e profissionais liberais que buscam controle total e inteligência de dados. Diferencia-se pela interface de alta fidelidade ("Profissional"), integração profunda com Inteligência Artificial (Google Gemini) para auditoria e categorização, e um sistema robusto de controle de caixa com travas de segurança.

2. Objetivos da Atualização (v3.3)

Auditoria Automatizada: Usar IA para encontrar erros, duplicidades e gastos recorrentes ocultos (assinaturas esquecidas).

Segurança de Caixa: Instituir limites diários de movimentação e alertas preventivos.

Agilidade: Permitir lançamentos ultrarrápidos via comandos de voz natural.

Gestão Inteligente: Transformar dados brutos em diagnósticos financeiros estratégicos.

3. Especificações Funcionais

3.1. Módulo Poupa Flex (Inteligência Artificial)

O menu "Poupa Flex" atua como um consultor financeiro digital, dividido em duas visões estratégicas:

A. Diagnóstico Estratégico (Consultoria)

Função: Analisa o resumo financeiro (Receitas, Despesas, Saldo, Margem).

Output: Gera um diagnóstico curto, 3 ações práticas sugeridas e uma meta financeira para o mês.

B. Auditoria Inteligente (AI Audit) - Novo

Objetivo: Analisar linha a linha das últimas 50 transações para encontrar padrões de risco ou desperdício.

Processamento (Gemini):

Detecção de Assinaturas: Identifica transações recorrentes com valores idênticos (ex: Netflix, Adobe, Spotify) e as lista separadamente para controle de custo fixo.

Alerta de Duplicidade: Verifica pagamentos idênticos em curto período de tempo.

Anomalias: Identifica gastos que fogem drasticamente do padrão médio.

Interface: Exibe relatórios visuais de "Assinaturas Detectadas" e "Alertas de Atenção".

3.2. Gestão de Lançamentos e Áudio (Voice-to-Finance)

Comando de Voz: Botão de microfone acessível no topo.

Input: Frases naturais como "Gastei 100 reais no mercado" ou "Recebi 500 de um freela".

Processamento: Transcrição de áudio para texto + Interpretação de IA para extrair Valor, Descrição, Categoria e Tipo.

Ação: Lançamento automático no sistema.

Nomenclatura: A área principal chama-se "Lançamentos".

Widget de Limite: Barra de progresso visual indicando o consumo do limite diário de movimentação.

3.3. Sistema de Pagamentos e Controle

Botão "Pagar": Exclusivo para despesas pendentes/atrasadas.

Fluxo de Baixa: Modal completo com:

Seleção visual de Banco de Saída (Nubank, Inter, Itaú, Caixa, Espécie).

Campos para Agência e Conta (rastreabilidade do beneficiário).

Data efetiva do pagamento.

Regra de Limite Diário:

Teto: R$ 5.000,00 por dia em saídas.

Alerta (Warning): Uso entre 80% e 99%.

Bloqueio (Error): Tentativa de pagamento que exceda 100% do limite.

4. Requisitos de Dados (Firestore)

Coleção: transactions

Estrutura do documento atualizada:

Campo

Tipo

Descrição

descricao

String

Nome da transação (ex: "Almoço Cliente")

valor

Number

Valor monetário (float)

tipo

String

'receita' ou 'despesa'

categoria

String

Mapeada pela IA ou selecionada manualmente

data_vencimento

DateString

YYYY-MM-DD

status

String

'pendente', 'pago', 'atrasado', 'receita'

bank_account_id

String

ID do banco utilizado na baixa

payment_date

DateString

Data real do pagamento

method

String

Forma de pagamento (Pix, Boleto, etc.)

agency

String

Agência do beneficiário (opcional)

account_number

String

Conta do beneficiário (opcional)

created_at

Timestamp

Data de criação do registro

5. Requisitos Não-Funcionais

Single File Component: Toda a lógica reside em flex_pro_app.jsx para facilidade de manutenção e compilação.

Performance de IA: As auditorias analisam apenas as últimas 50-100 transações para garantir resposta rápida (< 3s).

Segurança: Chaves de API injetadas em tempo de execução; validação de limites feita no client-side antes da submissão.

6. Critérios de Aceite (User Stories)

Como gestor, quero clicar em "Auditar" e ver uma lista separada de todas as minhas assinaturas mensais, para identificar custos que posso cortar.

Como usuário apressado, quero falar "Paguei 50 no Uber" e ver o lançamento feito e categorizado automaticamente.

Como dono da empresa, quero que o sistema bloqueie pagamentos se eu exceder R$ 5.000,00 no dia, para proteger meu caixa de erros ou fraudes.

Como usuário, quero identificar visualmente qual banco foi usado em cada despesa paga na listagem principal.

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://flexprogestao.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/f7bcd6b5-5897-4e17-9776-6266376c6330).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
