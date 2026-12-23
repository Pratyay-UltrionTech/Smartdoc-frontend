/** Export helpers for batch extraction results. */

import * as XLSX from 'xlsx'
import type { BatchJob, BatchUploadItem } from '../../api/batch'

function downloadBlob(filename: string, content: string | Blob, mime: string) {
  const blob = content instanceof Blob ? content : new Blob([content], { type: mime })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  anchor.click()
  URL.revokeObjectURL(url)
}

function flattenValue(value: unknown): string {
  if (value === null || value === undefined) return ''
  if (typeof value === 'object') return JSON.stringify(value)
  return String(value)
}

export function buildExportRows(
  items: BatchUploadItem[],
  job: BatchJob | null,
): Array<Record<string, string | number>> {
  const extractedKeys = new Set<string>()
  for (const item of items) {
    for (const key of Object.keys(item.extracted_data || {})) extractedKeys.add(key)
  }
  const dynamicKeys = [...extractedKeys].sort()

  return items.map((item) => {
    const data = item.extracted_data || {}
    const row: Record<string, string | number> = {
      file_name: item.filename,
      batch_job: job?.name || item.job_id || '',
      status: item.status,
      confidence: item.extraction_confidence ?? data.extraction_confidence ?? '',
      uploaded_time: item.created_at || '',
      processed_time:
        typeof data.processed_at === 'string' ? data.processed_at : item.updated_at || '',
      document_type: item.document_type,
      size_bytes: item.size_bytes,
    }
    for (const key of dynamicKeys) {
      row[key] = flattenValue(data[key])
    }
    return row
  })
}

export function exportBatchResults(
  items: BatchUploadItem[],
  job: BatchJob | null,
  format: 'csv' | 'xlsx' | 'json',
) {
  const stamp = new Date().toISOString().slice(0, 10)
  const base = `batch-results-${(job?.name || 'job').replace(/\s+/g, '-').toLowerCase()}-${stamp}`
  const rows = buildExportRows(items, job)

  if (format === 'json') {
    downloadBlob(`${base}.json`, JSON.stringify(rows, null, 2), 'application/json')
    return
  }

  if (format === 'csv') {
    if (rows.length === 0) {
      downloadBlob(`${base}.csv`, '', 'text/csv;charset=utf-8')
      return
    }
    const headers = Object.keys(rows[0])
    const lines = [
      headers.join(','),
      ...rows.map((row) =>
        headers
          .map((key) => {
            const text = String(row[key] ?? '')
            return /[",\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text
          })
          .join(','),
      ),
    ]
    downloadBlob(`${base}.csv`, lines.join('\n'), 'text/csv;charset=utf-8')
    return
  }

  const sheet = XLSX.utils.json_to_sheet(rows)
  const book = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(book, sheet, 'Results')
  XLSX.writeFile(book, `${base}.xlsx`)
}

export function downloadMetadataJson(items: BatchUploadItem[], job: BatchJob | null) {
  const stamp = new Date().toISOString().slice(0, 10)
  const payload = {
    job: job
      ? {
          id: job.id,
          name: job.name,
          document_type: job.document_type,
        }
      : null,
    exported_at: new Date().toISOString(),
    documents: items.map((item) => ({
      id: item.id,
      filename: item.filename,
      status: item.status,
      document_type: item.document_type,
      size_bytes: item.size_bytes,
      created_at: item.created_at,
      updated_at: item.updated_at,
      extraction_confidence: item.extraction_confidence,
      page_count: item.page_count,
      extracted_data: item.extracted_data || {},
    })),
  }
  downloadBlob(
    `batch-metadata-${(job?.name || 'job').replace(/\s+/g, '-').toLowerCase()}-${stamp}.json`,
    JSON.stringify(payload, null, 2),
    'application/json',
  )
}
