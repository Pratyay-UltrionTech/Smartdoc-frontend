import { useState } from 'react'

type RawExtractionAccordionProps = {
  structuredData: Record<string, unknown>
  rawText?: string | null
}

export default function UniversalRawExtractionAccordion({
  structuredData,
  rawText,
}: RawExtractionAccordionProps) {
  const [open, setOpen] = useState(false)
  const [copied, setCopied] = useState(false)
  const json = JSON.stringify(structuredData ?? {}, null, 2)

  async function copyJson() {
    try {
      await navigator.clipboard.writeText(json)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1600)
    } catch {
      setCopied(false)
    }
  }

  return (
    <section className="udi-raw">
      <button
        type="button"
        className={`udi-accordion-trigger${open ? ' open' : ''}`}
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
      >
        <span>Raw Extracted Data</span>
        <span className="udi-accordion-chevron" aria-hidden>
          {open ? '−' : '+'}
        </span>
      </button>

      {open ? (
        <div className="udi-accordion-body">
          <div className="udi-raw-toolbar">
            <p>Formatted JSON returned by the dynamic extraction model.</p>
            <button type="button" className="udi-btn udi-btn-secondary" onClick={() => void copyJson()}>
              {copied ? 'Copied' : 'Copy JSON'}
            </button>
          </div>
          <pre className="udi-json">
            <code>{json}</code>
          </pre>
          {rawText ? (
            <details className="udi-raw-text">
              <summary>OCR / extracted text</summary>
              <pre>{rawText}</pre>
            </details>
          ) : null}
        </div>
      ) : null}
    </section>
  )
}
