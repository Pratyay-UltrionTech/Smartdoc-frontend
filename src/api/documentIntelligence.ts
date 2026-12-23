import { authFetch } from './http'

export const EXTRACTABLE_FIELDS = [
  {
    key: 'policyholder_name',
    label: 'Policyholder Name',
    placeholder: 'Enter policyholder name',
    input: 'text',
  },
  {
    key: 'date_of_issue',
    label: 'Date of Issue',
    placeholder: 'dd-mm-yyyy',
    input: 'date',
  },
  {
    key: 'expiration_date',
    label: 'Expiration Date',
    placeholder: 'dd-mm-yyyy',
    input: 'date',
  },
  {
    key: 'provider_name',
    label: 'Provider Name',
    placeholder: 'Enter provider name',
    input: 'text',
  },
  {
    key: 'policyholder_address',
    label: 'Policyholder Address',
    placeholder: 'Enter policyholder address',
    input: 'textarea',
  },
  {
    key: 'policy_number',
    label: 'Policy Number',
    placeholder: 'Enter policy number',
    input: 'text',
  },
  {
    key: 'premium_amount',
    label: 'Premium Amount',
    placeholder: 'Enter premium amount',
    input: 'text',
  },
  {
    key: 'deductibles_premiums',
    label: 'Deductibles & Premiums',
    placeholder: 'Enter deductibles & premiums',
    input: 'text',
  },
  {
    key: 'terms_exclusions',
    label: 'Terms & Exclusions',
    placeholder: 'Enter terms & exclusions',
    input: 'textarea',
  },
] as const

export type FieldKey = (typeof EXTRACTABLE_FIELDS)[number]['key']

export type ExtractedFields = Record<FieldKey, string>

export type FieldConfidences = Record<FieldKey, number>

export type HighlightRect = {
  x: number
  y: number
  w: number
  h: number
}

export type FieldHighlight = {
  page: number
  rects: HighlightRect[]
}

export type FieldHighlights = Partial<Record<FieldKey, FieldHighlight[]>>

export type AnalyzeResponse = {
  document_id: string
  filename: string
  blob_name: string
  blob_url: string
  chunk_count: number
  pageCount: number
  wordCount: number
  fields: ExtractedFields
  field_confidences: FieldConfidences
  accuracy: number
  highlights: FieldHighlights
}

export type SaveExtractionPayload = {
  pdf_id: string
  pdfName: string
  blob_name: string
  pageCount: number
  wordCount: number
  chunk_count: number
  ai_fields: ExtractedFields
  reviewed_fields: ExtractedFields
  field_confidences: FieldConfidences
}

async function readError(response: Response, fallback: string): Promise<string> {
  try {
    const payload = (await response.json()) as { detail?: string }
    return payload.detail || fallback
  } catch {
    return fallback
  }
}

export async function analyzeDocument(file: File): Promise<AnalyzeResponse> {
  const body = new FormData()
  body.append('file', file)

  const response = await authFetch('/api/document-intelligence/analyze', {
    method: 'POST',
    body,
  })

  if (!response.ok) {
    throw new Error(await readError(response, 'Document analysis failed.'))
  }

  return response.json() as Promise<AnalyzeResponse>
}

export async function saveExtraction(payload: SaveExtractionPayload): Promise<void> {
  const response = await authFetch('/api/document-intelligence/save', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })

  if (!response.ok) {
    throw new Error(await readError(response, 'Save failed.'))
  }
}
