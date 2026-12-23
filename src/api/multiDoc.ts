import { authFetch } from './http'

export type MultiDocFileRow = {
  name: string
  date: string
  status: 'Uploading' | 'Uploaded' | 'Failed'
  size: number
  blob_name?: string
  chunk_count?: number
  error?: string
  localId: string
}

export type UploadMultiDocResult = {
  name: string
  date: string
  status: 'Uploaded' | 'Failed'
  size: number
  blob_name: string
  chunk_count?: number
  error?: string
}

export type ChatMultiDocResponse = {
  answer: string
  sources: string[]
}

export async function uploadMultiDocs(files: File[]): Promise<UploadMultiDocResult[]> {
  const body = new FormData()
  for (const file of files) {
    body.append('files', file)
  }

  const response = await authFetch('/api/upload-multi-doc', {
    method: 'POST',
    body,
  })

  if (!response.ok) {
    throw new Error(await readError(response, 'Upload failed.'))
  }

  return response.json() as Promise<UploadMultiDocResult[]>
}

export async function chatMultiDoc(
  question: string,
  blobNames: string[],
): Promise<ChatMultiDocResponse> {
  const response = await authFetch('/api/chat-multidoc', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ question, blob_names: blobNames }),
  })

  if (!response.ok) {
    throw new Error(await readError(response, 'Chat failed.'))
  }

  return response.json() as Promise<ChatMultiDocResponse>
}

export async function deleteBlob(blobName: string): Promise<void> {
  const response = await authFetch('/api/delete-blob', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ blob_name: blobName }),
  })

  if (!response.ok) {
    throw new Error(await readError(response, 'Delete failed.'))
  }
}

export async function deleteMultipleBlobs(blobNames: string[]): Promise<void> {
  if (!blobNames.length) return

  const response = await authFetch('/api/delete-multiple-blobs', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ blob_names: blobNames }),
  })

  if (!response.ok) {
    throw new Error(await readError(response, 'Cleanup failed.'))
  }
}

async function readError(response: Response, fallback: string): Promise<string> {
  try {
    const payload = (await response.json()) as { detail?: string }
    return payload.detail || fallback
  } catch {
    return fallback
  }
}

export function formatBytes(size: number): string {
  if (size < 1024) return `${size} B`
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`
  return `${(size / (1024 * 1024)).toFixed(1)} MB`
}
