/** API client for Batch Processing demo module. */

import { authFetch } from './http'

export type BatchJob = {
  id: string
  name: string
  document_type: string
  frequency: string
  time: string
  enabled: boolean
  uploaded_document_count?: number
  created_by: string
  owner_id: string
  created_at: string
  updated_at: string
}

export type BatchRun = {
  id: string
  job_id: string
  job_name: string
  run_time: string
  status: string
  documents_processed: number
  duration_seconds: number
  triggered_by: string
  created_by: string
}

export type BatchSummary = {
  configured_jobs: number
  successful_runs: number
  failed_runs: number
  documents_processed: number
}

export type BatchJobInput = {
  name: string
  document_type: string
  frequency: string
  time: string
  enabled: boolean
}

export type BatchUploadItem = {
  id: string
  job_id?: string
  filename: string
  content_type: string
  size_bytes: number
  document_type: string
  status: 'queued' | 'uploaded' | 'extracted' | 'failed' | string
  owner_id: string
  created_by: string
  created_at: string
  updated_at: string
  error?: string | null
  has_file?: boolean
  file_url?: string | null
  extraction_confidence?: string | number | null
  page_count?: string | number | null
  extracted_data?: Record<string, string | number>
  extracted_table?: Array<{ field: string; value: string }>
}

export const BATCH_MAX_FILES = 20
export const BATCH_MAX_FILE_BYTES = 40 * 1024 * 1024
export const BATCH_ALLOWED_EXTENSIONS = ['.pdf', '.docx', '.txt', '.png', '.jpg', '.jpeg'] as const

export const BATCH_DOCUMENT_TYPES = [
  'Insurance',
  'Bank Statement',
  'Audit Report',
  'Generic',
] as const

export const BATCH_FREQUENCIES = [
  { value: 'daily', label: 'Daily' },
  { value: 'weekly', label: 'Weekly' },
  { value: 'monthly', label: 'Monthly' },
] as const

export const BATCH_UPLOAD_ACCEPT = '.pdf,.docx,.txt,.png,.jpg,.jpeg,application/pdf,text/plain'

export function formatBatchBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

async function readError(response: Response, fallback: string): Promise<string> {
  try {
    const body = (await response.json()) as { detail?: unknown }
    const detail = body.detail
    if (typeof detail === 'string' && detail.trim()) return detail
    if (Array.isArray(detail)) {
      const parts = detail
        .map((entry) => {
          if (typeof entry === 'string') return entry
          if (entry && typeof entry === 'object' && 'msg' in entry) {
            return String((entry as { msg?: unknown }).msg || '')
          }
          return ''
        })
        .filter(Boolean)
      if (parts.length) return parts.join(' ')
    }
  } catch {
    // ignore
  }
  if (response.status === 404) return fallback.replace(/\.$/, '') + ' (not found).'
  if (response.status === 409) return fallback.replace(/\.$/, '') + ' (conflict).'
  return fallback
}

export function batchFileExtension(name: string): string {
  const idx = name.lastIndexOf('.')
  return idx >= 0 ? name.slice(idx).toLowerCase() : ''
}

export function batchFrequencyLabel(value: string): string {
  const match = BATCH_FREQUENCIES.find((item) => item.value === value)
  return match?.label || value
}

export async function fetchBatchSummary(): Promise<BatchSummary> {
  const response = await authFetch('/api/batch/summary')
  if (!response.ok) throw new Error(await readError(response, 'Failed to load batch summary.'))
  return (await response.json()) as BatchSummary
}

export async function fetchBatchJobs(): Promise<BatchJob[]> {
  const response = await authFetch('/api/batch/jobs')
  if (!response.ok) throw new Error(await readError(response, 'Failed to load batch jobs.'))
  const body = (await response.json()) as { items: BatchJob[] }
  return body.items || []
}

export async function fetchBatchJob(jobId: string): Promise<BatchJob> {
  const response = await authFetch(`/api/batch/jobs/${jobId}`)
  if (!response.ok) throw new Error(await readError(response, 'Failed to load batch job.'))
  const body = (await response.json()) as { job: BatchJob }
  return body.job
}

export async function createBatchJob(payload: BatchJobInput): Promise<BatchJob> {
  const response = await authFetch('/api/batch/jobs', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  if (!response.ok) throw new Error(await readError(response, 'Failed to create batch job.'))
  const body = (await response.json()) as { job: BatchJob }
  return body.job
}

export async function updateBatchJob(
  jobId: string,
  payload: Partial<BatchJobInput>,
): Promise<BatchJob> {
  const response = await authFetch(`/api/batch/jobs/${jobId}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  if (!response.ok) throw new Error(await readError(response, 'Failed to update batch job.'))
  const body = (await response.json()) as { job: BatchJob }
  return body.job
}

export async function deleteBatchJob(jobId: string): Promise<void> {
  const response = await authFetch(`/api/batch/jobs/${jobId}`, { method: 'DELETE' })
  if (!response.ok) throw new Error(await readError(response, 'Failed to delete batch job.'))
}

export async function runBatchJobNow(jobId: string): Promise<BatchRun> {
  const response = await authFetch(`/api/batch/jobs/${jobId}/run-now`, { method: 'POST' })
  if (!response.ok) throw new Error(await readError(response, 'Failed to run batch job.'))
  const body = (await response.json()) as { run: BatchRun }
  return body.run
}

export async function fetchBatchRuns(limit = 100): Promise<BatchRun[]> {
  const response = await authFetch(`/api/batch/runs?limit=${limit}`)
  if (!response.ok) throw new Error(await readError(response, 'Failed to load batch runs.'))
  const body = (await response.json()) as { items: BatchRun[] }
  return body.items || []
}

export async function uploadBatchFiles(
  jobId: string,
  files: File[],
): Promise<BatchUploadItem[]> {
  const form = new FormData()
  form.append('job_id', jobId)
  for (const file of files) form.append('files', file)
  const response = await authFetch('/api/batch/uploads', {
    method: 'POST',
    body: form,
  })
  if (!response.ok) throw new Error(await readError(response, 'Failed to upload batch files.'))
  const body = (await response.json()) as { items: BatchUploadItem[] }
  return body.items || []
}

export async function fetchJobUploads(jobId: string): Promise<BatchUploadItem[]> {
  const response = await authFetch(`/api/batch/jobs/${jobId}/uploads`)
  if (!response.ok) throw new Error(await readError(response, 'Failed to load job uploads.'))
  const body = (await response.json()) as { items: BatchUploadItem[] }
  return body.items || []
}

export async function fetchBatchUploads(): Promise<BatchUploadItem[]> {
  const response = await authFetch('/api/batch/uploads')
  if (!response.ok) throw new Error(await readError(response, 'Failed to load batch uploads.'))
  const body = (await response.json()) as { items: BatchUploadItem[] }
  return body.items || []
}

export async function fetchBatchUploadDetail(uploadId: string): Promise<BatchUploadItem> {
  const response = await authFetch(`/api/batch/uploads/${uploadId}`)
  if (!response.ok) throw new Error(await readError(response, 'Failed to load extraction details.'))
  const body = (await response.json()) as { item: BatchUploadItem }
  return body.item
}

export async function deleteBatchUpload(uploadId: string): Promise<void> {
  const response = await authFetch(`/api/batch/uploads/${uploadId}`, { method: 'DELETE' })
  if (!response.ok) throw new Error(await readError(response, 'Failed to delete upload.'))
}

export async function retryBatchUpload(uploadId: string): Promise<BatchUploadItem> {
  const response = await authFetch(`/api/batch/uploads/${uploadId}/retry`, { method: 'POST' })
  if (!response.ok) throw new Error(await readError(response, 'Failed to retry upload.'))
  const body = (await response.json()) as { item: BatchUploadItem }
  return body.item
}

export async function fetchBatchUploadFileObjectUrl(
  uploadId: string,
): Promise<{ objectUrl: string; contentType: string; filename: string }> {
  const response = await authFetch(`/api/batch/uploads/${uploadId}/file`)
  if (!response.ok) throw new Error(await readError(response, 'Failed to load document file.'))
  const contentType = response.headers.get('content-type') || 'application/octet-stream'
  const disposition = response.headers.get('content-disposition') || ''
  const match = /filename\*?=(?:UTF-8''|")?([^\";]+)/i.exec(disposition)
  const filename = match ? decodeURIComponent(match[1].replace(/"/g, '')) : 'document'
  const blob = await response.blob()
  return {
    objectUrl: URL.createObjectURL(blob),
    contentType: blob.type || contentType,
    filename,
  }
}

export const BATCH_TIMEZONE = 'Asia/Kolkata'

export function formatBatchTimestamp(value: string | undefined | null): string {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleString('en-IN', {
    timeZone: BATCH_TIMEZONE,
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  })
}

export function formatBatchScheduleTime(time: string | undefined | null): string {
  if (!time) return '—'
  return `${time} IST`
}

export function batchStatusLabel(status: string): string {
  const key = (status || '').toLowerCase()
  if (key === 'queued') return 'Queued'
  if (key === 'uploaded') return 'Processing'
  if (key === 'extracted') return 'Extracted'
  if (key === 'failed') return 'Failed'
  if (key === 'processing') return 'Processing'
  return status || '—'
}

export function batchStatusClass(status: string): string {
  const key = (status || '').toLowerCase()
  if (key === 'extracted') return 'ok'
  if (key === 'uploaded' || key === 'processing') return 'info'
  if (key === 'queued') return 'queued'
  if (key === 'failed') return 'fail'
  return 'off'
}

export function humanizeBatchField(key: string): string {
  return key
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (char) => char.toUpperCase())
}
