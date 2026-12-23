import { authFetch } from './http'

export async function smartCompare(pdf1: File, pdf2: File): Promise<string> {
  const body = new FormData()
  body.append('pdf1', pdf1)
  body.append('pdf2', pdf2)

  const response = await authFetch('/api/compare', {
    method: 'POST',
    body,
  })

  if (!response.ok) {
    throw new Error(await readError(response, 'Smart compare failed.'))
  }

  const payload = (await response.json()) as { html_result: string }
  return payload.html_result
}

export async function sideBySideCompare(
  file1: File,
  file2: File,
): Promise<{ pdf1Url: string; pdf2Url: string }> {
  const body = new FormData()
  body.append('file1', file1)
  body.append('file2', file2)

  const response = await authFetch('/api/compare-sbs', {
    method: 'POST',
    body,
  })

  if (!response.ok) {
    throw new Error(await readError(response, 'Side-by-side compare failed.'))
  }

  const payload = (await response.json()) as { pdf1: string; pdf2: string }
  return {
    pdf1Url: latin1ToPdfObjectUrl(payload.pdf1),
    pdf2Url: latin1ToPdfObjectUrl(payload.pdf2),
  }
}

function latin1ToPdfObjectUrl(latin1: string): string {
  const bytes = Uint8Array.from(latin1, (char) => char.charCodeAt(0))
  const blob = new Blob([bytes], { type: 'application/pdf' })
  return URL.createObjectURL(blob)
}

async function readError(response: Response, fallback: string): Promise<string> {
  try {
    const payload = (await response.json()) as { detail?: string }
    return payload.detail || fallback
  } catch {
    return fallback
  }
}
