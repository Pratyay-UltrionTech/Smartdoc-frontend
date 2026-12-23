import { useEffect, useMemo, useRef, useState } from 'react'
import {
  analyzeDocument,
  EXTRACTABLE_FIELDS,
  saveExtraction,
  type ExtractedFields,
  type FieldConfidences,
  type FieldHighlights,
  type FieldKey,
} from '../api/documentIntelligence'
import PdfHighlightViewer from '../components/PdfHighlightViewer'

const emptyFields = (): ExtractedFields =>
  Object.fromEntries(EXTRACTABLE_FIELDS.map((field) => [field.key, ''])) as ExtractedFields

const emptyConfidences = (): FieldConfidences =>
  Object.fromEntries(EXTRACTABLE_FIELDS.map((field) => [field.key, 0])) as FieldConfidences

export default function DocumentIntelligencePage() {
  const inputRef = useRef<HTMLInputElement>(null)
  const [file, setFile] = useState<File | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [fields, setFields] = useState<ExtractedFields>(emptyFields)
  const [aiFields, setAiFields] = useState<ExtractedFields>(emptyFields)
  const [confidences, setConfidences] = useState<FieldConfidences>(emptyConfidences)
  const [meta, setMeta] = useState({
    document_id: '',
    blob_name: '',
    pageCount: 0,
    wordCount: 0,
    chunk_count: 0,
  })
  const [highlights, setHighlights] = useState<FieldHighlights>({})
  const [activeField, setActiveField] = useState<FieldKey | null>(null)
  const [panelOpen, setPanelOpen] = useState(true)
  const [status, setStatus] = useState<'idle' | 'processing' | 'done' | 'error' | 'saving' | 'saved'>(
    'idle',
  )
  const [message, setMessage] = useState('')
  const [dirty, setDirty] = useState(false)

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl)
    }
  }, [previewUrl])

  const isPdf = useMemo(() => {
    if (!file) return false
    return file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')
  }, [file])

  const hasExtracted = useMemo(
    () => Boolean(meta.document_id) && EXTRACTABLE_FIELDS.some((field) => Boolean(fields[field.key])),
    [fields, meta.document_id],
  )

  function selectFile(next: File | null) {
    if (previewUrl) URL.revokeObjectURL(previewUrl)
    setFile(next)
    setPreviewUrl(next ? URL.createObjectURL(next) : null)
    setFields(emptyFields())
    setAiFields(emptyFields())
    setConfidences(emptyConfidences())
    setMeta({ document_id: '', blob_name: '', pageCount: 0, wordCount: 0, chunk_count: 0 })
    setHighlights({})
    setActiveField(null)
    setStatus('idle')
    setMessage('')
    setDirty(false)
  }

  async function handleExtract() {
    if (!file) {
      setStatus('error')
      setMessage('Choose a document first.')
      return
    }

    setStatus('processing')
    setMessage('Extracting fields…')
    setActiveField(null)
    setDirty(false)

    try {
      const result = await analyzeDocument(file)
      const nextFields = { ...emptyFields(), ...result.fields }
      setFields(nextFields)
      setAiFields(nextFields)
      setConfidences({ ...emptyConfidences(), ...result.field_confidences })
      setMeta({
        document_id: result.document_id,
        blob_name: result.blob_name,
        pageCount: result.pageCount || 0,
        wordCount: result.wordCount || 0,
        chunk_count: result.chunk_count || 0,
      })
      setHighlights(result.highlights || {})
      setStatus('done')
      const located = Object.keys(result.highlights || {}).length
      setMessage(
        `Extracted from ${result.chunk_count} chunks · ${located} fields located. Review fields, then Save for analytics.`,
      )
    } catch (error) {
      setStatus('error')
      setMessage(error instanceof Error ? error.message : 'Extraction failed.')
    }
  }

  async function handleSave() {
    if (!hasExtracted || !file || !meta.document_id) return

    setStatus('saving')
    setMessage('Saving reviewed extraction…')
    try {
      await saveExtraction({
        pdf_id: meta.document_id,
        pdfName: file.name,
        blob_name: meta.blob_name,
        pageCount: meta.pageCount,
        wordCount: meta.wordCount,
        chunk_count: meta.chunk_count,
        ai_fields: aiFields,
        reviewed_fields: fields,
        field_confidences: confidences,
      })
      setStatus('saved')
      setDirty(false)
      setMessage('Saved. This document now feeds Analytics.')
    } catch (error) {
      setStatus('error')
      setMessage(error instanceof Error ? error.message : 'Save failed.')
    }
  }

  function updateField(key: FieldKey, value: string) {
    setFields((prev) => ({ ...prev, [key]: value }))
    setDirty(true)
    if (status === 'saved') setStatus('done')
  }

  function focusField(key: FieldKey) {
    if (!fields[key] && !highlights[key]?.length) return
    setActiveField(key)
  }

  const statusClass =
    status === 'processing' || status === 'saving'
      ? 'processing'
      : status === 'saved' || status === 'done'
        ? 'done'
        : status

  return (
    <div className={`di-workspace${panelOpen ? '' : ' panel-collapsed'}`}>
      <aside className={`di-extract-panel${panelOpen ? '' : ' hidden'}`}>
        <div className="di-extract-top">
          <div className="di-extract-heading">
            <h2>Document Intelligence</h2>
            <p>Upload documents to extract structured data and insights.</p>
          </div>
          <button
            type="button"
            className="di-panel-toggle"
            onClick={() => setPanelOpen(false)}
            aria-label="Collapse panel"
          >
            ‹
          </button>
        </div>

        <button
          type="button"
          className="di-selected-box"
          onClick={() => inputRef.current?.click()}
        >
          <input
            ref={inputRef}
            type="file"
            accept=".pdf,.png,.jpg,.jpeg,.tif,.tiff,.bmp,.docx"
            hidden
            onChange={(event) => selectFile(event.target.files?.[0] ?? null)}
          />
          <span className="di-selected-label">
            {file ? `Selected: ${file.name}` : 'Click to select a document'}
          </span>
        </button>

        <div className="di-action-row">
          <button
            type="button"
            className="di-btn di-btn-primary"
            onClick={() => void handleExtract()}
            disabled={!file || status === 'processing' || status === 'saving'}
          >
            {status === 'processing' ? 'Extracting…' : 'Extract Data'}
          </button>
          <button
            type="button"
            className="di-btn di-btn-secondary"
            onClick={() => void handleSave()}
            disabled={!hasExtracted || status === 'processing' || status === 'saving'}
          >
            {status === 'saving' ? 'Saving…' : dirty ? 'Save changes' : 'Save'}
          </button>
        </div>

        {message ? <p className={`di-status di-status-${statusClass}`}>{message}</p> : null}

        <div className="di-field-scroll">
          {EXTRACTABLE_FIELDS.map((field) => {
            const value = fields[field.key]
            const hasHighlight = Boolean(highlights[field.key]?.length)
            const isActive = activeField === field.key
            const edited = aiFields[field.key] !== fields[field.key]

            return (
              <div
                key={field.key}
                className={`di-field-block${isActive ? ' active' : ''}${hasHighlight ? ' locatable' : ''}${edited ? ' edited' : ''}`}
                onClick={() => focusField(field.key)}
              >
                <label className="di-field-label" htmlFor={`di-${field.key}`}>
                  <span>
                    {field.label}
                    {edited ? <span className="di-field-edited">edited</span> : null}
                  </span>
                  {hasHighlight ? <span className="di-field-pin">in PDF</span> : null}
                </label>
                {field.input === 'textarea' ? (
                  <textarea
                    id={`di-${field.key}`}
                    className="di-field-input"
                    rows={3}
                    value={value}
                    placeholder={field.placeholder}
                    onChange={(event) => updateField(field.key, event.target.value)}
                    onFocus={() => focusField(field.key)}
                  />
                ) : (
                  <div className="di-input-wrap">
                    <input
                      id={`di-${field.key}`}
                      className="di-field-input"
                      value={value}
                      placeholder={field.placeholder}
                      onChange={(event) => updateField(field.key, event.target.value)}
                      onFocus={() => focusField(field.key)}
                    />
                    {field.input === 'date' ? (
                      <span className="di-input-icon" aria-hidden>
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                          <rect x="3.5" y="5" width="17" height="15" rx="2" />
                          <path d="M8 3.5v3M16 3.5v3M3.5 10h17" strokeLinecap="round" />
                        </svg>
                      </span>
                    ) : null}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </aside>

      <section className="di-viewer-shell">
        {previewUrl && isPdf ? (
          <PdfHighlightViewer
            fileUrl={previewUrl}
            highlights={highlights}
            activeField={activeField}
          />
        ) : previewUrl ? (
          <div className="di-viewer-empty">
            <p>Preview is available for PDF files.</p>
            <p className="di-drop-sub">The file can still be analyzed after upload.</p>
          </div>
        ) : (
          <div className="di-viewer-empty">
            <p>Your document will appear here</p>
            <p className="di-drop-sub">Select a PDF on the left to preview and extract fields.</p>
          </div>
        )}
      </section>

      {!panelOpen ? (
        <button
          type="button"
          className="di-panel-reopen"
          onClick={() => setPanelOpen(true)}
          aria-label="Open extract panel"
        >
          › Fields
        </button>
      ) : null}
    </div>
  )
}
