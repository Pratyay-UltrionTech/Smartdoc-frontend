import { useEffect, useRef, useState, type RefObject } from 'react'
import { Document, Page, pdfjs } from 'react-pdf'
import { sideBySideCompare } from '../api/compare'
import 'react-pdf/dist/Page/AnnotationLayer.css'
import 'react-pdf/dist/Page/TextLayer.css'

pdfjs.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url,
).toString()

const ZOOM_OPTIONS = [50, 75, 100, 125, 150, 200]
const PANE_PADDING = 28

type PaneProps = {
  title: string
  emptyLabel: string
  fileUrl: string | null
  page: number
  numPages: number
  zoom: number
  width: number
  onLoad: (pages: number) => void
  onScroll: (ratio: number) => void
  onPageChange: (page: number) => void
  onZoomChange: (zoom: number) => void
  scrollRef: RefObject<HTMLDivElement | null>
}

function UploadIcon() {
  return (
    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7">
      <path d="M12 16V5" strokeLinecap="round" />
      <path d="m8 8 4-4 4 4" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M5 19h14" strokeLinecap="round" />
    </svg>
  )
}

function DocIcon() {
  return (
    <svg width="42" height="42" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
      <path d="M7 3.5h7.5L19 8v12.5a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4.5a1 1 0 0 1 1-1Z" />
      <path d="M14.5 3.5V8H19" />
      <path d="M9 12h6M9 15.5h6" strokeLinecap="round" />
    </svg>
  )
}

function PdfPane({
  title,
  emptyLabel,
  fileUrl,
  page,
  numPages,
  zoom,
  width,
  onLoad,
  onScroll,
  onPageChange,
  onZoomChange,
  scrollRef,
}: PaneProps) {
  const maxPages = Math.max(numPages, 1)

  return (
    <div className="sbs-pane">
      <div className="sbs-pane-toolbar">
        <h3>{title}</h3>
        <div className="sbs-pane-controls">
          <div className="sbs-zoom-group">
            <button
              type="button"
              aria-label="Zoom out"
              onClick={() => onZoomChange(Math.max(50, zoom - 25))}
            >
              −
            </button>
            <select
              value={zoom}
              onChange={(event) => onZoomChange(Number(event.target.value))}
              aria-label="Zoom level"
            >
              {ZOOM_OPTIONS.map((option) => (
                <option key={option} value={option}>
                  {option}%
                </option>
              ))}
            </select>
            <button
              type="button"
              aria-label="Zoom in"
              onClick={() => onZoomChange(Math.min(200, zoom + 25))}
            >
              +
            </button>
          </div>

          <div className="sbs-page-group">
            <button
              type="button"
              aria-label="Previous page"
              disabled={page <= 1}
              onClick={() => onPageChange(page - 1)}
            >
              ↑
            </button>
            <input
              type="number"
              min={1}
              max={maxPages}
              value={page}
              onChange={(event) => onPageChange(Number(event.target.value) || 1)}
              aria-label="Page number"
            />
            <button
              type="button"
              aria-label="Next page"
              disabled={page >= maxPages}
              onClick={() => onPageChange(page + 1)}
            >
              ↓
            </button>
          </div>
        </div>
      </div>

      <div
        className="sbs-pane-scroll"
        ref={scrollRef}
        onScroll={(event) => {
          const node = event.currentTarget
          const max = node.scrollHeight - node.clientHeight
          onScroll(max > 0 ? node.scrollTop / max : 0)
        }}
      >
        {fileUrl ? (
          <Document
            file={fileUrl}
            loading={<div className="sbs-empty">Loading PDF…</div>}
            onLoadSuccess={({ numPages: next }) => onLoad(next)}
          >
            {Array.from({ length: numPages }, (_, index) => (
              <div key={index + 1} className="sbs-sheet" data-page={index + 1}>
                <Page
                  pageNumber={index + 1}
                  width={Math.round(width * (zoom / 100))}
                  renderTextLayer
                  renderAnnotationLayer
                />
              </div>
            ))}
          </Document>
        ) : (
          <div className="sbs-empty">
            <DocIcon />
            <p>{emptyLabel}</p>
          </div>
        )}
      </div>
    </div>
  )
}

function UploadZone({
  label,
  file,
  inputRef,
  dragOver,
  onDragOver,
  onDragLeave,
  onDrop,
  onPick,
}: {
  label: string
  file: File | null
  inputRef: RefObject<HTMLInputElement | null>
  dragOver: boolean
  onDragOver: () => void
  onDragLeave: () => void
  onDrop: (file: File) => void
  onPick: (file: File | null) => void
}) {
  return (
    <div
      className={`sbs-dropzone${dragOver ? ' over' : ''}${file ? ' has-file' : ''}`}
      onDragOver={(event) => {
        event.preventDefault()
        onDragOver()
      }}
      onDragLeave={onDragLeave}
      onDrop={(event) => {
        event.preventDefault()
        onDragLeave()
        const dropped = event.dataTransfer.files?.[0]
        if (dropped) onDrop(dropped)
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
        onChange={(event) => onPick(event.target.files?.[0] ?? null)}
      />
      <UploadIcon />
      <strong>{file ? file.name : label}</strong>
      <span>{file ? 'Click or drag to replace' : 'Click or drag to upload'}</span>
    </div>
  )
}

export default function SideBySideComparePage() {
  const leftInput = useRef<HTMLInputElement>(null)
  const rightInput = useRef<HTMLInputElement>(null)
  const leftScroll = useRef<HTMLDivElement>(null)
  const rightScroll = useRef<HTMLDivElement>(null)
  const syncing = useRef(false)

  const [file1, setFile1] = useState<File | null>(null)
  const [file2, setFile2] = useState<File | null>(null)
  const [url1, setUrl1] = useState<string | null>(null)
  const [url2, setUrl2] = useState<string | null>(null)
  const [panelOpen, setPanelOpen] = useState(true)
  const [dragOver, setDragOver] = useState<1 | 2 | null>(null)
  const [status, setStatus] = useState<'idle' | 'loading' | 'done' | 'error'>('idle')
  const [message, setMessage] = useState('')
  const [pages1, setPages1] = useState(0)
  const [pages2, setPages2] = useState(0)
  const [page1, setPage1] = useState(1)
  const [page2, setPage2] = useState(1)
  const [zoom, setZoom] = useState(100)
  const [width, setWidth] = useState(420)

  useEffect(() => {
    const left = leftScroll.current
    const right = rightScroll.current
    if (!left && !right) return

    const update = () => {
      const widths = [left, right]
        .filter((node): node is HTMLDivElement => Boolean(node))
        .map((node) => node.clientWidth - PANE_PADDING)
      if (!widths.length) return
      setWidth(Math.max(240, Math.floor(Math.min(...widths))))
    }

    update()
    const observer = new ResizeObserver(update)
    if (left) observer.observe(left)
    if (right) observer.observe(right)
    return () => observer.disconnect()
  }, [panelOpen, url1, url2])

  useEffect(() => {
    return () => {
      if (url1) URL.revokeObjectURL(url1)
      if (url2) URL.revokeObjectURL(url2)
    }
  }, [url1, url2])

  function setPdf(slot: 1 | 2, file: File | null) {
    if (file && file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      setStatus('error')
      setMessage('Only PDF files are supported.')
      return
    }

    const nextUrl = file ? URL.createObjectURL(file) : null
    if (slot === 1) {
      if (url1) URL.revokeObjectURL(url1)
      setFile1(file)
      setUrl1(nextUrl)
      setPages1(0)
      setPage1(1)
    } else {
      if (url2) URL.revokeObjectURL(url2)
      setFile2(file)
      setUrl2(nextUrl)
      setPages2(0)
      setPage2(1)
    }
    setStatus('idle')
    setMessage('')
  }

  function syncScroll(source: 'left' | 'right', ratio: number) {
    if (syncing.current) return
    syncing.current = true
    const target = source === 'left' ? rightScroll.current : leftScroll.current
    if (target) {
      const max = target.scrollHeight - target.clientHeight
      target.scrollTop = ratio * Math.max(max, 0)
    }
    const maxPages = Math.max(pages1, pages2, 1)
    const approx = Math.min(maxPages, Math.max(1, Math.round(ratio * maxPages) || 1))
    setPage1(approx)
    setPage2(approx)
    requestAnimationFrame(() => {
      syncing.current = false
    })
  }

  function jumpPage(slot: 1 | 2, next: number) {
    const maxPages = Math.max(slot === 1 ? pages1 : pages2, 1)
    const clamped = Math.min(maxPages, Math.max(1, next))
    if (slot === 1) setPage1(clamped)
    else setPage2(clamped)

    const root = slot === 1 ? leftScroll.current : rightScroll.current
    root?.querySelector(`[data-page="${clamped}"]`)?.scrollIntoView({
      behavior: 'smooth',
      block: 'start',
    })

    // keep pages loosely synced
    const other = slot === 1 ? 2 : 1
    const otherMax = Math.max(other === 1 ? pages1 : pages2, 1)
    const otherPage = Math.min(otherMax, clamped)
    if (other === 1) setPage1(otherPage)
    else setPage2(otherPage)
    const otherRoot = other === 1 ? leftScroll.current : rightScroll.current
    otherRoot?.querySelector(`[data-page="${otherPage}"]`)?.scrollIntoView({
      behavior: 'smooth',
      block: 'start',
    })
  }

  async function handleCompare() {
    if (!file1 || !file2) {
      setStatus('error')
      setMessage('Upload both PDFs first.')
      return
    }

    setStatus('loading')
    setMessage('Building highlighted PDFs…')
    try {
      const result = await sideBySideCompare(file1, file2)
      if (url1) URL.revokeObjectURL(url1)
      if (url2) URL.revokeObjectURL(url2)
      setUrl1(result.pdf1Url)
      setUrl2(result.pdf2Url)
      setPanelOpen(false)
      setStatus('done')
      setMessage('Highlights ready. Pink = only in primary, yellow = only in comparison.')
    } catch (error) {
      setStatus('error')
      setMessage(error instanceof Error ? error.message : 'Compare failed.')
    }
  }

  return (
    <div className={`sbs-workspace${panelOpen ? '' : ' collapsed'}`}>
      <aside className={`sbs-side${panelOpen ? '' : ' hidden'}`}>
        <div className="sbs-side-copy">
          <h2>Compare Documents</h2>
          <p>Upload two PDFs to detect changes and differences</p>
        </div>

        <UploadZone
          label="Primary Document"
          file={file1}
          inputRef={leftInput}
          dragOver={dragOver === 1}
          onDragOver={() => setDragOver(1)}
          onDragLeave={() => setDragOver(null)}
          onDrop={(file) => setPdf(1, file)}
          onPick={(file) => setPdf(1, file)}
        />

        <UploadZone
          label="Comparison Document"
          file={file2}
          inputRef={rightInput}
          dragOver={dragOver === 2}
          onDragOver={() => setDragOver(2)}
          onDragLeave={() => setDragOver(null)}
          onDrop={(file) => setPdf(2, file)}
          onPick={(file) => setPdf(2, file)}
        />

        <button
          type="button"
          className="di-primary"
          onClick={() => void handleCompare()}
          disabled={status === 'loading' || !file1 || !file2}
        >
          {status === 'loading' ? 'Comparing…' : 'Compare Documents'}
        </button>

        {message ? (
          <p className={`di-status di-status-${status === 'loading' ? 'processing' : status}`}>
            {message}
          </p>
        ) : null}
      </aside>

      <button
        type="button"
        className="sbs-edge-toggle"
        onClick={() => setPanelOpen((open) => !open)}
        aria-label={panelOpen ? 'Collapse upload panel' : 'Expand upload panel'}
      >
        {panelOpen ? '‹' : '›'}
      </button>

      <section className="sbs-viewers">
        <div className="sbs-dual">
          <PdfPane
            title="Primary Document"
            emptyLabel="Upload Primary Document"
            fileUrl={url1}
            page={page1}
            numPages={pages1}
            zoom={zoom}
            width={width}
            onLoad={setPages1}
            onScroll={(ratio) => syncScroll('left', ratio)}
            onPageChange={(next) => jumpPage(1, next)}
            onZoomChange={setZoom}
            scrollRef={leftScroll}
          />
          <PdfPane
            title="Comparison Document"
            emptyLabel="Upload Comparison Document"
            fileUrl={url2}
            page={page2}
            numPages={pages2}
            zoom={zoom}
            width={width}
            onLoad={setPages2}
            onScroll={(ratio) => syncScroll('right', ratio)}
            onPageChange={(next) => jumpPage(2, next)}
            onZoomChange={setZoom}
            scrollRef={rightScroll}
          />
        </div>
      </section>
    </div>
  )
}
