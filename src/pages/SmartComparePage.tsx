import { useRef, useState, type RefObject } from 'react'
import { smartCompare } from '../api/compare'

type Slot = 'primary' | 'comparison'

function FileIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7">
      <path d="M7 3.5h7.5L19 8v12.5a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4.5a1 1 0 0 1 1-1Z" />
      <path d="M14.5 3.5V8H19" />
    </svg>
  )
}

function CompareIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M8 7H4v10h4" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M16 7h4v10h-4" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M9 12h6" strokeLinecap="round" />
      <path d="m13 9 3 3-3 3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export default function SmartComparePage() {
  const primaryRef = useRef<HTMLInputElement>(null)
  const comparisonRef = useRef<HTMLInputElement>(null)
  const [primary, setPrimary] = useState<File | null>(null)
  const [comparison, setComparison] = useState<File | null>(null)
  const [htmlResult, setHtmlResult] = useState('')
  const [status, setStatus] = useState<'idle' | 'loading' | 'done' | 'error'>('idle')
  const [message, setMessage] = useState('')
  const [showSame, setShowSame] = useState(true)
  const [showAdded, setShowAdded] = useState(true)
  const [showRemoved, setShowRemoved] = useState(true)
  const [dragOver, setDragOver] = useState<Slot | null>(null)

  function assignFile(slot: Slot, file: File | null) {
    if (file && file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      setStatus('error')
      setMessage('Only PDF files are supported.')
      return
    }
    if (slot === 'primary') setPrimary(file)
    else setComparison(file)
    setHtmlResult('')
    setStatus('idle')
    setMessage('')
  }

  async function handleCompare() {
    if (!primary || !comparison) {
      setStatus('error')
      setMessage('Upload both documents first.')
      return
    }

    setStatus('loading')
    setMessage('Comparing documents…')
    try {
      const html = await smartCompare(primary, comparison)
      setHtmlResult(html)
      setStatus('done')
      setMessage('')
    } catch (error) {
      setStatus('error')
      setMessage(error instanceof Error ? error.message : 'Compare failed.')
    }
  }

  function renderDropzone(
    slot: Slot,
    file: File | null,
    inputRef: RefObject<HTMLInputElement | null>,
    label: string,
  ) {
    return (
      <div
        className={`sc-dropzone${dragOver === slot ? ' over' : ''}${file ? ' has-file' : ''}`}
        onDragOver={(event) => {
          event.preventDefault()
          setDragOver(slot)
        }}
        onDragLeave={() => setDragOver(null)}
        onDrop={(event) => {
          event.preventDefault()
          setDragOver(null)
          const dropped = event.dataTransfer.files?.[0]
          if (dropped) assignFile(slot, dropped)
        }}
        onClick={() => inputRef.current?.click()}
        role="button"
        tabIndex={0}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault()
            inputRef.current?.click()
          }
        }}
      >
        <input
          ref={inputRef}
          type="file"
          accept="application/pdf,.pdf"
          hidden
          onChange={(event) => assignFile(slot, event.target.files?.[0] ?? null)}
        />
        <FileIcon />
        <strong>{file ? file.name : label}</strong>
        <span>{file ? 'Click or drag to replace' : 'Click or drag to upload'}</span>
      </div>
    )
  }

  const filterClass = [
    showSame ? 'show-same' : 'hide-same',
    showAdded ? 'show-added' : 'hide-added',
    showRemoved ? 'show-removed' : 'hide-removed',
  ].join(' ')

  return (
    <div className="sc-workspace">
      <aside className="sc-side">
        <div className="sc-side-copy">
          <h2>Document Comparison</h2>
          <p>Upload two documents to detect changes and differences</p>
        </div>

        <div className="sc-uploads">
          {renderDropzone('primary', primary, primaryRef, 'Primary Document')}
          {renderDropzone('comparison', comparison, comparisonRef, 'Comparison Document')}
        </div>

        <button
          type="button"
          className="sc-compare-btn"
          onClick={() => void handleCompare()}
          disabled={status === 'loading' || !primary || !comparison}
        >
          <CompareIcon />
          {status === 'loading' ? 'Comparing…' : 'Compare Documents'}
        </button>

        {message ? (
          <p className={`di-status di-status-${status === 'loading' ? 'processing' : status}`}>
            {message}
          </p>
        ) : null}
      </aside>

      <section className="sc-main">
        <div className="sc-filter-bar">
          <label className="sc-filter">
            <input
              type="checkbox"
              checked={showSame}
              onChange={(event) => setShowSame(event.target.checked)}
            />
            <span>Same text</span>
          </label>
          <label className="sc-filter">
            <input
              type="checkbox"
              checked={showAdded}
              onChange={(event) => setShowAdded(event.target.checked)}
            />
            <span className="sc-swatch added" aria-hidden />
            <span>Added text</span>
          </label>
          <label className="sc-filter">
            <input
              type="checkbox"
              checked={showRemoved}
              onChange={(event) => setShowRemoved(event.target.checked)}
            />
            <span className="sc-swatch removed" aria-hidden />
            <span>Removed text</span>
          </label>
        </div>

        <div className={`sc-result-card ${filterClass}`}>
          {htmlResult ? (
            <div
              className="cmp-html sc-html"
              dangerouslySetInnerHTML={{ __html: htmlResult }}
            />
          ) : (
            <div className="sc-empty">
              <p>Upload two PDFs and click Compare Documents</p>
              <span>Same, added, and removed text will appear in one merged view.</span>
            </div>
          )}
        </div>
      </section>
    </div>
  )
}
