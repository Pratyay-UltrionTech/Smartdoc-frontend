/** API client for the isolated PII & PHI Detector module. */

import { authFetch } from './http'

export type PiiEntity = {
  entity_type: string
  text: string
  start: number
  end: number
  confidence: number
}

export type PiiAnalyzeResponse = {
  success: boolean
  original_text: string
  masked_text: string
  entities: PiiEntity[]
  file_extension: string
  masked_filename: string
  masked_content_type: string
  masked_file_base64: string
}

export const PII_SUPPORTED_EXTENSIONS = ['.pdf', '.docx', '.txt'] as const

export const PII_SUPPORTED_ACCEPT = '.pdf,.docx,.txt,application/pdf,text/plain'

export const PII_MAX_UPLOAD_BYTES = 40 * 1024 * 1024

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export function validatePiiFile(file: File): string | null {
  const name = file.name.toLowerCase()
  const ok = PII_SUPPORTED_EXTENSIONS.some((ext) => name.endsWith(ext))
  if (!ok) return 'Unsupported file type. Please upload a PDF, DOCX, or TXT file.'
  if (file.size <= 0) return 'The selected file is empty.'
  if (file.size > PII_MAX_UPLOAD_BYTES) {
    return `File exceeds the ${PII_MAX_UPLOAD_BYTES / (1024 * 1024)} MB limit.`
  }
  return null
}

export function confidencePercent(score: number): string {
  const pct = score <= 1 ? score * 100 : score
  return `${pct.toFixed(1)}%`
}

export function getPiiExtension(name: string): string {
  const match = /\.[^.]+$/.exec(name.trim().toLowerCase())
  return match?.[0] ?? ''
}

export function base64ToObjectUrl(base64: string, contentType: string): string {
  const binary = atob(base64)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i)
  }
  const blob = new Blob([bytes], { type: contentType || 'application/octet-stream' })
  return URL.createObjectURL(blob)
}

export function downloadObjectUrl(url: string, filename: string) {
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  anchor.rel = 'noopener'
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
}

async function readError(response: Response, fallback: string): Promise<string> {
  try {
    const body = (await response.json()) as { detail?: string | { msg?: string }[] }
    if (typeof body.detail === 'string' && body.detail.trim()) return body.detail
    if (Array.isArray(body.detail) && body.detail[0]?.msg) return body.detail[0].msg
  } catch {
    // ignore parse errors
  }
  return fallback
}

export async function analyzePiiDocument(file: File): Promise<PiiAnalyzeResponse> {
  const form = new FormData()
  form.append('file', file)
  const response = await authFetch('/api/pii/analyze', {
    method: 'POST',
    body: form,
  })
  if (!response.ok) {
    throw new Error(await readError(response, 'PII/PHI analysis failed.'))
  }
  return (await response.json()) as PiiAnalyzeResponse
}
