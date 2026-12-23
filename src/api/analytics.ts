import { authFetch } from './http'

import { EXTRACTABLE_FIELDS, type FieldKey } from './documentIntelligence'

export type AnalyticsFilter = 'all' | 'day' | 'week' | 'month'

export type AnalyticsSummary = {
  total_pdfs: number
  field_confidences: Partial<Record<FieldKey, number>>
  top_review_fields: Array<{ key: string; label: string; count: number }>
  lowest_accuracy_pdf: { pdfName: string; accuracy: number; pdf_id?: string } | null
}

export type AnalyticsTrendPoint = {
  date: string
  avg_accuracy: number
}

export type AnalyticsPdfRow = {
  pdf_id: string
  pdfName: string
  accuracy: number
  field_confidences: Partial<Record<FieldKey, number>>
  pageCount: number
  wordCount: number
  timestamp: string
  correction_accuracy: number
  review_count: number
}

const TABLE_CONF_KEYS: FieldKey[] = [
  'policyholder_name',
  'policy_number',
  'date_of_issue',
]

export const ANALYTICS_CONF_COLUMNS = TABLE_CONF_KEYS.map((key) => ({
  key,
  label: EXTRACTABLE_FIELDS.find((field) => field.key === key)?.label || key,
}))

async function readError(response: Response, fallback: string): Promise<string> {
  try {
    const payload = (await response.json()) as { detail?: string }
    return payload.detail || fallback
  } catch {
    return fallback
  }
}

export async function fetchAnalyticsSummary(
  filter: AnalyticsFilter,
): Promise<AnalyticsSummary> {
  const response = await authFetch('/api/analytics', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ filter }),
  })
  if (!response.ok) throw new Error(await readError(response, 'Failed to load analytics.'))
  return response.json() as Promise<AnalyticsSummary>
}

export async function fetchAnalyticsTrends(
  filter: AnalyticsFilter,
): Promise<AnalyticsTrendPoint[]> {
  const response = await authFetch('/api/analytics/trends', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ filter }),
  })
  if (!response.ok) throw new Error(await readError(response, 'Failed to load trends.'))
  const payload = (await response.json()) as { trend: AnalyticsTrendPoint[] }
  return payload.trend || []
}

export async function fetchAnalyticsPdfDetails(): Promise<AnalyticsPdfRow[]> {
  const response = await authFetch('/api/analytics/pdf-details', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({}),
  })
  if (!response.ok) throw new Error(await readError(response, 'Failed to load PDF details.'))
  const payload = (await response.json()) as { pdfs: AnalyticsPdfRow[] }
  return payload.pdfs || []
}
