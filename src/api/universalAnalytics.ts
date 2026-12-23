/** API client for Universal Intelligence Analytics. */

import { authFetch } from './http'
export type UdiAnalyticsPeriod = 'today' | '7d' | '30d' | '90d' | 'custom' | 'all'

export type UdiAnalyticsFilters = {
  period: UdiAnalyticsPeriod
  dateFrom?: string
  dateTo?: string
  documentType?: string
}

export type UdiOverview = {
  total_documents: number
  documents_today: number
  documents_this_week: number
  documents_this_month: number
  average_confidence: number
  average_processing_ms: number
  total_pages: number
  total_words: number
  trends: {
    documents: number | null
    confidence: number | null
    processing_ms: number | null
  }
}

export type UdiTypeBreakdown = {
  total: number
  breakdown: Array<{
    document_type: string
    label: string
    count: number
    percentage: number
  }>
}

export type UdiConfidence = {
  average_by_type: Array<{
    document_type: string
    label: string
    average_confidence: number
    count: number
  }>
  distribution: Array<{ bucket: string; count: number }>
  highest: Array<{ id: string; document_name: string; document_type: string; confidence: number }>
  lowest: Array<{ id: string; document_name: string; document_type: string; confidence: number }>
  trend: Array<{ date: string; average_confidence: number }>
}

export type UdiProcessing = {
  average_ocr_ms: number
  average_ai_ms: number
  average_total_ms: number
  fastest: Array<{ id: string; document_name: string; total_ms: number; ocr_ms: number; ai_ms: number }>
  slowest: Array<{ id: string; document_name: string; total_ms: number; ocr_ms: number; ai_ms: number }>
  volume_trend: Array<{ date: string; count: number }>
}

export type UdiBanking = {
  banking_documents: number
  total_transactions: number
  total_debit: number
  total_credit: number
  average_transaction_value: number
  largest_transaction: number
  smallest_transaction: number
  volume_trend: Array<{ date: string; count: number }>
  monthly_breakdown: Array<{
    month: string
    debit: number
    credit: number
    transactions: number
  }>
}

export type UdiHandwritten = {
  total_handwritten: number
  average_readability: number
  average_ocr_confidence: number
  average_cleanup_improvement: number
  quality_distribution: Array<{ bucket: string; count: number }>
}

export type UdiEntities = {
  most_common_names: Array<{ text: string; count: number }>
  most_common_organizations: Array<{ text: string; count: number }>
  most_common_dates: Array<{ text: string; count: number }>
  most_common_amounts: Array<{ text: string; count: number }>
  most_common_locations: Array<{ text: string; count: number }>
  frequency: Array<{ type: string; count: number }>
}

export type UdiQuality = {
  average_quality: number
  average_readability: number
  blur_distribution: Array<{ bucket: string; count: number }>
  rotation_detection_count: number
  quality_trend: Array<{ date: string; average_quality: number }>
}

export type UdiActivity = {
  items: Array<{
    event: string
    label: string
    detail: string
    timestamp: string
  }>
}

export type UdiExportBundle = {
  generated_at: string
  filters: Record<string, string | null>
  overview: UdiOverview
  document_types: UdiTypeBreakdown
  confidence: UdiConfidence
  processing: UdiProcessing
  banking: UdiBanking
  handwritten: UdiHandwritten
  entities: UdiEntities
  quality: UdiQuality
  activity: UdiActivity
}

export const UDI_DOCUMENT_TYPE_OPTIONS = [
  { value: '', label: 'All types' },
  { value: 'INSURANCE', label: 'Insurance' },
  { value: 'BANK_STATEMENT', label: 'Bank Statements' },
  { value: 'BANK_PASSBOOK', label: 'Passbooks' },
  { value: 'AUDIT_REPORT', label: 'Audit Reports' },
  { value: 'PAYMENT_VOUCHER', label: 'Payment Vouchers' },
  { value: 'TRANSACTION_REPORT', label: 'Transaction Reports' },
  { value: 'HANDWRITTEN', label: 'Handwritten' },
  { value: 'GENERIC_DOCUMENT', label: 'Generic Documents' },
] as const

async function readError(response: Response, fallback: string): Promise<string> {
  try {
    const payload = (await response.json()) as { detail?: string }
    return payload.detail || fallback
  } catch {
    return fallback
  }
}

function toQuery(filters: UdiAnalyticsFilters): string {
  const params = new URLSearchParams()
  params.set('period', filters.period)
  if (filters.dateFrom) params.set('date_from', filters.dateFrom)
  if (filters.dateTo) params.set('date_to', filters.dateTo)
  if (filters.documentType) params.set('document_type', filters.documentType)
  return params.toString()
}

async function getJson<T>(path: string, filters: UdiAnalyticsFilters): Promise<T> {
  const response = await authFetch(`${path}?${toQuery(filters)}`)
  if (!response.ok) throw new Error(await readError(response, 'Analytics request failed.'))
  return response.json() as Promise<T>
}

export async function fetchUdiOverview(filters: UdiAnalyticsFilters) {
  return getJson<UdiOverview>('/api/universal-documents/analytics/overview', filters)
}

export async function fetchUdiDocumentTypes(filters: UdiAnalyticsFilters) {
  return getJson<UdiTypeBreakdown>('/api/universal-documents/analytics/document-types', filters)
}

export async function fetchUdiConfidence(filters: UdiAnalyticsFilters) {
  return getJson<UdiConfidence>('/api/universal-documents/analytics/confidence', filters)
}

export async function fetchUdiProcessing(filters: UdiAnalyticsFilters) {
  return getJson<UdiProcessing>('/api/universal-documents/analytics/processing', filters)
}

export async function fetchUdiBanking(filters: UdiAnalyticsFilters) {
  return getJson<UdiBanking>('/api/universal-documents/analytics/banking', filters)
}

export async function fetchUdiHandwritten(filters: UdiAnalyticsFilters) {
  return getJson<UdiHandwritten>('/api/universal-documents/analytics/handwritten', filters)
}

export async function fetchUdiEntities(filters: UdiAnalyticsFilters) {
  return getJson<UdiEntities>('/api/universal-documents/analytics/entities', filters)
}

export async function fetchUdiQuality(filters: UdiAnalyticsFilters) {
  return getJson<UdiQuality>('/api/universal-documents/analytics/quality', filters)
}

export async function fetchUdiActivity(filters: UdiAnalyticsFilters) {
  return getJson<UdiActivity>('/api/universal-documents/analytics/activity', filters)
}

export async function fetchUdiExportBundle(filters: UdiAnalyticsFilters) {
  return getJson<UdiExportBundle>('/api/universal-documents/analytics/export', filters)
}

export async function logUdiActivity(event: string, label: string, detail = '') {
  await authFetch('/api/universal-documents/analytics/activity', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ event, label, detail }),
  })
}

export function formatMs(ms: number): string {
  if (!ms) return '—'
  if (ms < 1000) return `${Math.round(ms)} ms`
  return `${(ms / 1000).toFixed(1)} s`
}

export function formatNumber(value: number): string {
  return new Intl.NumberFormat('en-IN').format(value)
}

export function trendLabel(value: number | null | undefined): string {
  if (value == null) return '—'
  const sign = value > 0 ? '+' : ''
  return `${sign}${value.toFixed(1)}%`
}
