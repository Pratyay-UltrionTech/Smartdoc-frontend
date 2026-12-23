/** API client and types for Universal Document Intelligence. */

import { authFetch } from './http'
export type DocumentType =
  | 'INSURANCE'
  | 'BANK_STATEMENT'
  | 'BANK_PASSBOOK'
  | 'AUDIT_REPORT'
  | 'PAYMENT_VOUCHER'
  | 'TRANSACTION_REPORT'
  | 'HANDWRITTEN'
  | 'GENERIC_DOCUMENT'

export type ExtractionStatus = 'pending' | 'processing' | 'completed' | 'failed'

export type ScriptType = 'HANDWRITTEN' | 'PRINTED' | 'MIXED'

export type TableData = {
  columns: string[]
  rows: unknown[][]
}

export type DocumentQuality = {
  quality_score: number
  readability_score: number
  blur_score: number
  brightness: number
  contrast: number
  rotation_degrees: number
  rotation_detected: boolean
  handwriting_detected: boolean
}

export type ScriptDetection = {
  script_type: ScriptType
  confidence: number
}

export type DetectedEntity = {
  text: string
  type: string
  confidence: number
}

export type KeyHighlight = {
  label: string
  value: string
}

export type UniversalUploadResponse = {
  id: string
  document_name: string
  document_type: DocumentType | null
  confidence: number | null
  reasoning?: string | null
  structured_data: Record<string, unknown>
  table_data: TableData
  page_count: number
  word_count: number
  blob_url: string | null
  status: ExtractionStatus
  message: string
  content_type: string | null
  file_extension: string | null
  size_bytes: number
  raw_text: string | null
  cleaned_text?: string | null
  quality?: DocumentQuality | null
  script?: ScriptDetection | null
  entities?: DetectedEntity[]
  key_highlights?: KeyHighlight[]
  created_at?: string | null
  updated_at?: string | null
}

export type DocumentTypeResponse = {
  document_type: DocumentType
  confidence: number
  reasoning: string | null
  document_name: string | null
  message: string
}

export type UniversalListResponse = {
  items: UniversalUploadResponse[]
  total: number
}

export const SUPPORTED_EXTENSIONS = [
  '.pdf',
  '.png',
  '.jpg',
  '.jpeg',
  '.docx',
  '.txt',
  '.csv',
  '.xlsx',
] as const

export const SUPPORTED_ACCEPT =
  '.pdf,.png,.jpg,.jpeg,.docx,.txt,.csv,.xlsx,application/pdf,image/png,image/jpeg,text/plain,text/csv,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'

export const MAX_UPLOAD_BYTES = 40 * 1024 * 1024

export const DOCUMENT_TYPE_LABELS: Record<DocumentType, string> = {
  INSURANCE: 'Insurance',
  BANK_STATEMENT: 'Bank Statement',
  BANK_PASSBOOK: 'Bank Passbook',
  AUDIT_REPORT: 'Audit Report',
  PAYMENT_VOUCHER: 'Payment Voucher',
  TRANSACTION_REPORT: 'Transaction Report',
  HANDWRITTEN: 'Handwritten',
  GENERIC_DOCUMENT: 'Generic Document',
}

async function readError(response: Response, fallback: string): Promise<string> {
  try {
    const payload = (await response.json()) as { detail?: string | Array<{ msg?: string }> }
    if (typeof payload.detail === 'string') return payload.detail
    if (Array.isArray(payload.detail) && payload.detail[0]?.msg) {
      return payload.detail.map((item) => item.msg).filter(Boolean).join('; ')
    }
    return fallback
  } catch {
    return fallback
  }
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export function getFileExtension(filename: string): string {
  const idx = filename.lastIndexOf('.')
  return idx >= 0 ? filename.slice(idx).toLowerCase() : ''
}

export function validateUniversalFile(file: File): string | null {
  const ext = getFileExtension(file.name)
  if (!SUPPORTED_EXTENSIONS.includes(ext as (typeof SUPPORTED_EXTENSIONS)[number])) {
    return `Unsupported file type "${ext || 'unknown'}". Allowed: PDF, PNG, JPG, DOCX, TXT, CSV, XLSX.`
  }
  if (file.size <= 0) return 'Uploaded file is empty.'
  if (file.size > MAX_UPLOAD_BYTES) {
    return `File is too large (${formatBytes(file.size)}). Maximum is ${formatBytes(MAX_UPLOAD_BYTES)}.`
  }
  return null
}

export function confidenceTone(score: number | null | undefined): 'high' | 'mid' | 'low' | 'none' {
  if (score == null || Number.isNaN(score)) return 'none'
  if (score >= 90) return 'high'
  if (score >= 75) return 'mid'
  return 'low'
}

export function downloadTextFile(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  anchor.click()
  URL.revokeObjectURL(url)
}

export function tableToCsv(table: TableData): string {
  const escape = (value: string) => {
    if (/[",\n]/.test(value)) return `"${value.replaceAll('"', '""')}"`
    return value
  }
  const cell = (value: unknown) => {
    if (value == null) return ''
    if (typeof value === 'string') return value
    if (typeof value === 'number' || typeof value === 'boolean') return String(value)
    return JSON.stringify(value)
  }
  const lines = [
    table.columns.map(escape).join(','),
    ...table.rows.map((row) => table.columns.map((_, i) => escape(cell(row[i]))).join(',')),
  ]
  return lines.join('\n')
}

export async function uploadUniversalDocument(file: File): Promise<UniversalUploadResponse> {
  const body = new FormData()
  body.append('file', file)

  const response = await authFetch('/api/universal-documents/upload', {
    method: 'POST',
    body,
  })

  if (!response.ok) {
    throw new Error(await readError(response, 'Universal document extraction failed.'))
  }

  return response.json() as Promise<UniversalUploadResponse>
}

export async function listUniversalDocuments(): Promise<UniversalListResponse> {
  const response = await authFetch('/api/universal-documents/list')
  if (!response.ok) {
    throw new Error(await readError(response, 'Unable to load extraction history.'))
  }
  return response.json() as Promise<UniversalListResponse>
}

export async function getUniversalDocument(id: string): Promise<UniversalUploadResponse> {
  const response = await authFetch(`/api/universal-documents/${encodeURIComponent(id)}`)
  if (!response.ok) {
    throw new Error(await readError(response, 'Unable to load extraction.'))
  }
  return response.json() as Promise<UniversalUploadResponse>
}

export async function detectUniversalDocumentType(file: File): Promise<DocumentTypeResponse> {
  const body = new FormData()
  body.append('file', file)

  const response = await authFetch('/api/universal-documents/detect-type', {
    method: 'POST',
    body,
  })

  if (!response.ok) {
    throw new Error(await readError(response, 'Document type detection failed.'))
  }

  return response.json() as Promise<DocumentTypeResponse>
}
