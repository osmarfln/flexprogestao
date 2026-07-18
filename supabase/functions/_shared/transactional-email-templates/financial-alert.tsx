import * as React from 'npm:react@18.3.1'
import {
  Body,
  Container,
  Head,
  Heading,
  Html,
  Preview,
  Section,
  Text,
  Button,
  Hr,
} from 'npm:@react-email/components@0.0.22'
import type { TemplateEntry } from './registry.ts'

interface Props {
  assetName?: string
  assetSymbol?: string
  assetType?: string
  variationPercent?: number
  thresholdPercent?: number
  direction?: 'up' | 'down'
  price?: number | null
  message?: string
  appUrl?: string
}

const fmt = (n?: number) =>
  typeof n === 'number' && isFinite(n)
    ? n.toLocaleString('pt-BR', { maximumFractionDigits: 2 })
    : '—'

const Email = ({
  assetName = 'Ativo',
  assetSymbol = '',
  assetType = 'index',
  variationPercent = 0,
  thresholdPercent = 0,
  direction = 'up',
  price = null,
  message = '',
  appUrl = 'https://flexprogestao.com/financial-center',
}: Props) => {
  const isUp = direction === 'up'
  const accent = isUp ? '#10b981' : '#ef4444'
  const arrow = isUp ? '▲' : '▼'
  const label = isUp ? 'ALTA DETECTADA' : 'QUEDA DETECTADA'
  const kind = assetType === 'crypto' ? 'Criptomoeda' : 'Índice'

  return (
    <Html lang="pt-BR" dir="ltr">
      <Head />
      <Preview>
        {arrow} {assetName} variou {variationPercent.toFixed(2)}% — limite {thresholdPercent}%
      </Preview>
      <Body style={main}>
        <Container style={container}>
          <Section style={header}>
            <Text style={brand}>Flex Pro Gestão</Text>
            <Text style={subBrand}>Assistente Flex · Alerta Financeiro</Text>
          </Section>

          <Section style={{ ...card, borderLeft: `4px solid ${accent}` }}>
            <Text style={{ ...badge, color: accent, borderColor: accent }}>
              {arrow} {label}
            </Text>
            <Heading style={h1}>{assetName}</Heading>
            <Text style={muted}>
              {kind} {assetSymbol ? `· ${assetSymbol}` : ''}
            </Text>

            <Text style={{ ...bigNumber, color: accent }}>
              {isUp ? '+' : ''}
              {variationPercent.toFixed(2)}%
            </Text>

            <Hr style={hr} />

            <Section style={grid}>
              <Text style={gridLabel}>Cotação atual</Text>
              <Text style={gridValue}>R$ {fmt(price ?? undefined)}</Text>
            </Section>
            <Section style={grid}>
              <Text style={gridLabel}>Limite configurado</Text>
              <Text style={gridValue}>±{thresholdPercent}%</Text>
            </Section>
            <Section style={grid}>
              <Text style={gridLabel}>Direção</Text>
              <Text style={gridValue}>{isUp ? 'Alta' : 'Queda'}</Text>
            </Section>

            {message && (
              <>
                <Hr style={hr} />
                <Text style={messageText}>{message}</Text>
              </>
            )}

            <Button href={appUrl} style={{ ...button, backgroundColor: accent }}>
              Ver no Centro Financeiro
            </Button>
          </Section>

          <Text style={footer}>
            Você recebeu este e-mail porque configurou um alerta no Flex Pro Gestão.
            Ajuste ou remova seus alertas em Centro Financeiro → Alertas de Mercado.
          </Text>
        </Container>
      </Body>
    </Html>
  )
}

export const template = {
  component: Email,
  subject: (data: Props) => {
    const arrow = data?.direction === 'down' ? '▼' : '▲'
    const v = (data?.variationPercent ?? 0).toFixed(2)
    return `${arrow} ${data?.assetName ?? 'Alerta'} ${data?.direction === 'down' ? '-' : '+'}${v}% — Flex Pro`
  },
  displayName: 'Alerta Financeiro',
  previewData: {
    assetName: 'Bitcoin',
    assetSymbol: 'BTC',
    assetType: 'crypto',
    variationPercent: 6.42,
    thresholdPercent: 5,
    direction: 'up',
    price: 358210.55,
    message: '🚀 Alta de 6.42% (limite 5%) — cotação atual: 358.210,55',
    appUrl: 'https://flexprogestao.com/financial-center',
  },
} satisfies TemplateEntry

const main = {
  backgroundColor: '#ffffff',
  fontFamily:
    "-apple-system, BlinkMacSystemFont, 'Segoe UI', 'DM Sans', Roboto, sans-serif",
  color: '#0f172a',
  margin: 0,
  padding: '24px 12px',
}
const container = { maxWidth: '560px', margin: '0 auto' }
const header = { padding: '4px 8px 20px' }
const brand = { fontSize: '20px', fontWeight: 700, color: '#0f172a', margin: 0 }
const subBrand = { fontSize: '12px', color: '#64748b', margin: '4px 0 0' }
const card = {
  backgroundColor: '#f8fafc',
  border: '1px solid #e2e8f0',
  borderRadius: '12px',
  padding: '24px',
}
const badge = {
  display: 'inline-block',
  fontSize: '11px',
  fontWeight: 700,
  letterSpacing: '0.08em',
  padding: '4px 10px',
  border: '1px solid',
  borderRadius: '999px',
  margin: '0 0 12px',
}
const h1 = { fontSize: '22px', fontWeight: 700, color: '#0f172a', margin: '0' }
const muted = { fontSize: '13px', color: '#64748b', margin: '4px 0 12px' }
const bigNumber = { fontSize: '40px', fontWeight: 800, margin: '8px 0 4px', lineHeight: '1' }
const hr = { borderColor: '#e2e8f0', margin: '16px 0' }
const grid = { display: 'flex', justifyContent: 'space-between', margin: '6px 0' }
const gridLabel = { fontSize: '13px', color: '#64748b', margin: 0 }
const gridValue = { fontSize: '13px', color: '#0f172a', fontWeight: 600, margin: 0 }
const messageText = { fontSize: '13px', color: '#334155', margin: '4px 0 12px' }
const button = {
  display: 'inline-block',
  color: '#ffffff',
  padding: '12px 20px',
  borderRadius: '8px',
  fontWeight: 600,
  fontSize: '14px',
  textDecoration: 'none',
  marginTop: '16px',
}
const footer = {
  fontSize: '11px',
  color: '#94a3b8',
  textAlign: 'center' as const,
  margin: '20px 8px 0',
  lineHeight: 1.5,
}
