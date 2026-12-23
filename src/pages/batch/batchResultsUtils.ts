/** Processing timeline + results filtering/summary helpers. */

import type { BatchUploadItem } from '../../api/batch'
import { formatDurationSeconds } from './batchAnalytics'

export type TimelineStep = {
  id: string
  label: string
  status: 'done' | 'active' | 'pending' | 'failed'
  timestamp?: string | null
}

export type ResultsSummary = {
  total: number
  successful: number
  failed: number
  queued: number
  averageConfidence: number | null
  averageProcessingSeconds: number | null
  totalPages: number
  totalFileSize: number
}

export type ResultsFilters = {
  search: string
  status: string
  documentType: string
  confidenceMin: string
  confidenceMax: string
  uploadDateFrom: string
  uploadDateTo: string
  processedDateFrom: string
  processedDateTo: string
  onlyFailed: boolean
  onlySuccessful: boolean
  onlyQueued: boolean
}

export const EMPTY_RESULTS_FILTERS: ResultsFilters = {
  search: '',
  status: 'all',
  documentType: 'all',
  confidenceMin: '',
  confidenceMax: '',
  uploadDateFrom: '',
  uploadDateTo: '',
  processedDateFrom: '',
  processedDateTo: '',
  onlyFailed: false,
  onlySuccessful: false,
  onlyQueued: false,
}

function toNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null
  const n = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(n) ? n : null
}

function dayStart(value: string): number {
  return Date.parse(`${value}T00:00:00`)
}

function dayEnd(value: string): number {
  return Date.parse(`${value}T23:59:59`)
}

export function buildProcessingTimeline(item: BatchUploadItem): TimelineStep[] {
  const status = (item.status || '').toLowerCase()
  const processedAt =
    typeof item.extracted_data?.processed_at === 'string'
      ? item.extracted_data.processed_at
      : null
  const failed = status === 'failed'
  const extracted = status === 'extracted'
  const processing = status === 'uploaded' || status === 'processing'
  const queued = status === 'queued'

  const steps: TimelineStep[] = [
    {
      id: 'uploaded',
      label: 'Uploaded',
      status: 'done',
      timestamp: item.created_at,
    },
    {
      id: 'queued',
      label: 'Queued',
      status: queued ? 'active' : 'done',
      timestamp: item.created_at,
    },
    {
      id: 'processing',
      label: 'Processing Started',
      status: processing ? 'active' : extracted ? 'done' : failed ? 'failed' : 'pending',
      timestamp: processing || extracted || failed ? item.updated_at : null,
    },
    {
      id: 'ocr',
      label: 'OCR Completed',
      status: extracted ? 'done' : processing ? 'active' : failed ? 'failed' : 'pending',
      timestamp: extracted ? processedAt || item.updated_at : null,
    },
    {
      id: 'extraction',
      label: 'Extraction Completed',
      status: extracted ? 'done' : failed ? 'failed' : 'pending',
      timestamp: extracted ? processedAt || item.updated_at : null,
    },
    {
      id: 'finished',
      label: failed ? 'Failed' : 'Finished',
      status: extracted ? 'done' : failed ? 'failed' : 'pending',
      timestamp: extracted || failed ? item.updated_at : null,
    },
  ]

  return steps
}

export function computeResultsSummary(items: BatchUploadItem[]): ResultsSummary {
  let successful = 0
  let failed = 0
  let queued = 0
  const confidences: number[] = []
  const durations: number[] = []
  let totalPages = 0
  let totalFileSize = 0

  for (const item of items) {
    totalFileSize += item.size_bytes || 0
    const pages = toNumber(item.page_count ?? item.extracted_data?.page_count)
    if (pages !== null) totalPages += pages

    const status = (item.status || '').toLowerCase()
    if (status === 'extracted') {
      successful += 1
      const confidence = toNumber(
        item.extraction_confidence ?? item.extracted_data?.extraction_confidence,
      )
      if (confidence !== null) confidences.push(confidence)
      const start = Date.parse(item.created_at || '')
      const end = Date.parse(item.updated_at || '')
      if (Number.isFinite(start) && Number.isFinite(end) && end >= start) {
        durations.push(Math.round((end - start) / 1000))
      }
    } else if (status === 'failed') {
      failed += 1
    } else {
      queued += 1
    }
  }

  return {
    total: items.length,
    successful,
    failed,
    queued,
    averageConfidence:
      confidences.length > 0
        ? Math.round((confidences.reduce((a, b) => a + b, 0) / confidences.length) * 10) / 10
        : null,
    averageProcessingSeconds:
      durations.length > 0
        ? Math.round(durations.reduce((a, b) => a + b, 0) / durations.length)
        : null,
    totalPages,
    totalFileSize,
  }
}

export function filterResultsItems(
  items: BatchUploadItem[],
  filters: ResultsFilters,
): BatchUploadItem[] {
  const query = filters.search.trim().toLowerCase()

  return items.filter((item) => {
    const status = (item.status || '').toLowerCase()
    const data = item.extracted_data || {}
    const confidence = toNumber(item.extraction_confidence ?? data.extraction_confidence)

    if (filters.onlyFailed && status !== 'failed') return false
    if (filters.onlySuccessful && status !== 'extracted') return false
    if (filters.onlyQueued && status !== 'queued' && status !== 'uploaded') return false
    if (filters.status !== 'all' && status !== filters.status.toLowerCase()) return false
    if (filters.documentType !== 'all' && item.document_type !== filters.documentType) return false

    if (filters.confidenceMin !== '') {
      const min = Number(filters.confidenceMin)
      if (!Number.isFinite(min) || confidence === null || confidence < min) return false
    }
    if (filters.confidenceMax !== '') {
      const max = Number(filters.confidenceMax)
      if (!Number.isFinite(max) || confidence === null || confidence > max) return false
    }

    const uploadedMs = Date.parse(item.created_at || '')
    if (filters.uploadDateFrom) {
      const from = dayStart(filters.uploadDateFrom)
      if (!Number.isFinite(uploadedMs) || uploadedMs < from) return false
    }
    if (filters.uploadDateTo) {
      const to = dayEnd(filters.uploadDateTo)
      if (!Number.isFinite(uploadedMs) || uploadedMs > to) return false
    }

    const processedRaw =
      typeof data.processed_at === 'string' ? data.processed_at : item.updated_at || ''
    const processedMs = Date.parse(processedRaw)
    if (filters.processedDateFrom) {
      const from = dayStart(filters.processedDateFrom)
      if (!Number.isFinite(processedMs) || processedMs < from) return false
    }
    if (filters.processedDateTo) {
      const to = dayEnd(filters.processedDateTo)
      if (!Number.isFinite(processedMs) || processedMs > to) return false
    }

    if (query) {
      const haystack = [
        item.filename,
        item.document_type,
        item.status,
        String(data.reference_id ?? ''),
        String(data.policy_number ?? ''),
        String(data.audit_id ?? ''),
        String(data.account_number ?? ''),
        ...Object.values(data).map((value) => String(value ?? '')),
      ]
        .join(' ')
        .toLowerCase()
      if (!haystack.includes(query)) return false
    }

    return true
  })
}

export function formatSummaryDuration(seconds: number | null): string {
  return formatDurationSeconds(seconds)
}

export const RESULTS_PAGE_SIZE_KEY = 'batch-results-page-size'
export const RESULTS_PAGE_KEY_PREFIX = 'batch-results-page:'

export function readStoredPageSize(): number {
  try {
    const raw = localStorage.getItem(RESULTS_PAGE_SIZE_KEY)
    const value = Number(raw)
    if (value === 25 || value === 50 || value === 100) return value
  } catch {
    // ignore
  }
  return 25
}

export function readStoredPage(jobId: string): number {
  try {
    const raw = sessionStorage.getItem(`${RESULTS_PAGE_KEY_PREFIX}${jobId}`)
    const value = Number(raw)
    if (Number.isFinite(value) && value >= 1) return Math.floor(value)
  } catch {
    // ignore
  }
  return 1
}

export function storePage(jobId: string, page: number) {
  try {
    sessionStorage.setItem(`${RESULTS_PAGE_KEY_PREFIX}${jobId}`, String(page))
  } catch {
    // ignore
  }
}

export function storePageSize(size: number) {
  try {
    localStorage.setItem(RESULTS_PAGE_SIZE_KEY, String(size))
  } catch {
    // ignore
  }
}

export function describeAuditAction(action: string): string {
  switch (action) {
    case 'BATCH_JOB_CREATED':
      return 'Batch created'
    case 'BATCH_JOB_UPDATED':
      return 'Batch updated'
    case 'BATCH_JOB_DELETED':
      return 'Batch deleted'
    case 'BATCH_JOB_EXECUTED':
      return 'Batch run executed'
    case 'BATCH_FILE_UPLOADED':
      return 'Documents uploaded'
    case 'BATCH_FILE_EXTRACTED':
      return 'Document extraction completed'
    case 'BATCH_FILE_DELETED':
      return 'Document deleted'
    default:
      return action.replaceAll('_', ' ').toLowerCase()
  }
}
