// Registry of all transactional email templates.
// Add new templates by importing them and registering under a kebab-case key.

import type { ComponentType } from 'npm:react@18.3.1'
import { template as financialAlert } from './financial-alert.tsx'

export interface TemplateEntry {
  component: ComponentType<any>
  subject: string | ((data: any) => string)
  displayName?: string
  previewData?: Record<string, unknown>
  to?: string | ((data: any) => string)
}

export const TEMPLATES: Record<string, TemplateEntry> = {
  'financial-alert': financialAlert,
}
