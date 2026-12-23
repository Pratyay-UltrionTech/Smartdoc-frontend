import { useMemo } from 'react'
import type { DocumentType, UniversalUploadResponse } from '../../api/universalDocuments'
import {
  DOCUMENT_TYPE_LABELS,
  confidenceTone,
} from '../../api/universalDocuments'

type SummaryCardsProps = {
  result: UniversalUploadResponse
}

function IconType() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
      <path d="M7 3.5h7.5L19 8v12.5a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4.5a1 1 0 0 1 1-1Z" />
      <path d="M14.5 3.5V8H19" />
    </svg>
  )
}

function IconConfidence() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
      <path d="M12 3.5 19.5 7v5.2c0 4.4-3.1 7.9-7.5 9.3-4.4-1.4-7.5-4.9-7.5-9.3V7L12 3.5Z" />
      <path d="m9.2 12 1.9 1.9 3.8-4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function IconPages() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
      <path d="M8 5.5h7.5L19 9v10.5a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1v-13a1 1 0 0 1 1-1Z" />
      <path d="M15.5 5.5V9H19" />
      <path d="M5 8.5v10a1 1 0 0 0 1 1h1" strokeLinecap="round" />
    </svg>
  )
}

function IconWords() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
      <path d="M5 7h14M5 12h10M5 17h12" strokeLinecap="round" />
    </svg>
  )
}

function typeLabel(value: DocumentType | null): string {
  if (!value) return 'Unknown'
  return DOCUMENT_TYPE_LABELS[value] ?? value
}

export default function UniversalSummaryCards({ result }: SummaryCardsProps) {
  const tone = confidenceTone(result.confidence)
  const confidenceLabel = useMemo(() => {
    if (result.confidence == null) return '—'
    return `${Math.round(result.confidence)}%`
  }, [result.confidence])

  return (
    <section className="udi-summary" aria-label="Extraction summary">
      <article className="udi-summary-card">
        <div className="udi-summary-icon">
          <IconType />
        </div>
        <div>
          <p className="udi-summary-label">Document Type</p>
          <p className="udi-summary-value">{typeLabel(result.document_type)}</p>
        </div>
      </article>

      <article className="udi-summary-card">
        <div className="udi-summary-icon">
          <IconConfidence />
        </div>
        <div>
          <p className="udi-summary-label">Confidence Score</p>
          <p className="udi-summary-value">
            <span className={`udi-confidence udi-confidence-${tone}`}>{confidenceLabel}</span>
          </p>
        </div>
      </article>

      <article className="udi-summary-card">
        <div className="udi-summary-icon">
          <IconPages />
        </div>
        <div>
          <p className="udi-summary-label">Pages</p>
          <p className="udi-summary-value">{result.page_count.toLocaleString()}</p>
        </div>
      </article>

      <article className="udi-summary-card">
        <div className="udi-summary-icon">
          <IconWords />
        </div>
        <div>
          <p className="udi-summary-label">Words Extracted</p>
          <p className="udi-summary-value">{result.word_count.toLocaleString()}</p>
        </div>
      </article>
    </section>
  )
}
