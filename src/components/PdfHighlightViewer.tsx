import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { Document, Page, pdfjs } from 'react-pdf'
import type { FieldHighlight, FieldHighlights, FieldKey } from '../api/documentIntelligence'
import 'react-pdf/dist/Page/AnnotationLayer.css'
import 'react-pdf/dist/Page/TextLayer.css'

pdfjs.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url,
).toString()

type PdfHighlightViewerProps = {
  fileUrl: string
  highlights: FieldHighlights
  activeField: FieldKey | null
}

const HIGHLIGHT_COLOR = 'rgba(15, 118, 110, 0.32)'
const BASE_PAGE_WIDTH = 720

function flattenHighlights(highlights: FieldHighlights) {
  const items: Array<{ field: FieldKey; page: number; rects: FieldHighlight['rects'] }> = []
  for (const [field, pages] of Object.entries(highlights) as Array<
    [FieldKey, FieldHighlight[] | undefined]
  >) {
    for (const hit of pages || []) {
      items.push({ field, page: hit.page, rects: hit.rects })
    }
  }
  return items
}

export default function PdfHighlightViewer({
  fileUrl,
  highlights,
  activeField,
}: PdfHighlightViewerProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const [numPages, setNumPages] = useState(0)
  const [page, setPage] = useState(1)
  const [zoom, setZoom] = useState(100)
  const [search, setSearch] = useState('')
  const [fitWidth, setFitWidth] = useState(640)

  const flat = useMemo(() => flattenHighlights(highlights), [highlights])
  const pageWidth = Math.round(fitWidth * (zoom / 100))

  useEffect(() => {
    const node = containerRef.current
    if (!node) return

    const update = () => setFitWidth(Math.max(320, Math.min(BASE_PAGE_WIDTH, node.clientWidth - 48)))
    update()
    const observer = new ResizeObserver(update)
    observer.observe(node)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    setPage(1)
    setZoom(100)
    setSearch('')
  }, [fileUrl])

  useEffect(() => {
    if (!activeField) return
    const target = containerRef.current?.querySelector(
      `[data-field-highlight="${activeField}"]`,
    ) as HTMLElement | null
    if (!target) return
    target.scrollIntoView({ behavior: 'smooth', block: 'center' })
    const pageNode = target.closest('[data-page]')
    const pageNumber = Number(pageNode?.getAttribute('data-page') || 0)
    if (pageNumber > 0) setPage(pageNumber)
  }, [activeField])

  function goToPage(next: number) {
    const clamped = Math.min(Math.max(1, next), Math.max(numPages, 1))
    setPage(clamped)
    const target = containerRef.current?.querySelector(`[data-page="${clamped}"]`)
    target?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  function handleScroll() {
    const root = containerRef.current
    if (!root || !numPages) return
    const pages = Array.from(root.querySelectorAll('[data-page]')) as HTMLElement[]
    const mid = root.scrollTop + root.clientHeight / 3
    let current = 1
    for (const node of pages) {
      if (node.offsetTop <= mid) {
        current = Number(node.dataset.page || 1)
      }
    }
    setPage(current)
  }

  function runSearch(event: FormEvent) {
    event.preventDefault()
    const query = search.trim().toLowerCase()
    if (!query || !containerRef.current) return
    const nodes = Array.from(
      containerRef.current.querySelectorAll('.react-pdf__Page__textContent span'),
    ) as HTMLElement[]
    const match = nodes.find((node) => (node.textContent || '').toLowerCase().includes(query))
    if (match) {
      match.scrollIntoView({ behavior: 'smooth', block: 'center' })
      match.classList.add('di-search-hit')
      window.setTimeout(() => match.classList.remove('di-search-hit'), 1600)
    }
  }

  return (
    <div className="di-pdf-shell">
      <div className="di-pdf-toolbar">
        <div className="di-pdf-page-controls">
          <input
            type="number"
            min={1}
            max={Math.max(numPages, 1)}
            value={page}
            onChange={(event) => goToPage(Number(event.target.value) || 1)}
            aria-label="Current page"
          />
          <span>/ {Math.max(numPages, 1)}</span>
        </div>

        <div className="di-pdf-zoom-controls">
          <button type="button" onClick={() => setZoom((value) => Math.max(50, value - 10))} aria-label="Zoom out">
            −
          </button>
          <span>{zoom}%</span>
          <button type="button" onClick={() => setZoom((value) => Math.min(200, value + 10))} aria-label="Zoom in">
            +
          </button>
        </div>

        <form className="di-pdf-search" onSubmit={runSearch}>
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search in document..."
          />
        </form>
      </div>

      <div className="pdf-viewer" ref={containerRef} onScroll={handleScroll}>
        <Document
          file={fileUrl}
          loading={<div className="di-viewer-empty">Loading PDF…</div>}
          error={<div className="di-viewer-empty">Unable to load PDF preview.</div>}
          onLoadSuccess={({ numPages: next }) => setNumPages(next)}
        >
          {Array.from({ length: numPages }, (_, index) => {
            const pageNumber = index + 1
            const pageHighlights = flat.filter((item) => item.page === pageNumber)

            return (
              <div key={pageNumber} className="pdf-page-wrap" data-page={pageNumber}>
                <Page
                  pageNumber={pageNumber}
                  width={pageWidth}
                  renderTextLayer
                  renderAnnotationLayer={false}
                />
                <div className="pdf-highlight-layer">
                  {pageHighlights.map((item, highlightIndex) =>
                    item.rects.map((rect, rectIndex) => {
                      const isActive = activeField === item.field
                      return (
                        <div
                          key={`${item.field}-${highlightIndex}-${rectIndex}`}
                          data-field-highlight={item.field}
                          className={`pdf-highlight${isActive ? ' active' : ''}`}
                          style={{
                            left: `${rect.x * 100}%`,
                            top: `${rect.y * 100}%`,
                            width: `${rect.w * 100}%`,
                            height: `${Math.max(rect.h * 100, 1.2)}%`,
                            background: HIGHLIGHT_COLOR,
                          }}
                          title={item.field}
                        />
                      )
                    }),
                  )}
                </div>
              </div>
            )
          })}
        </Document>
      </div>
    </div>
  )
}
