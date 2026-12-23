import { useEffect, useMemo, useRef, useState } from 'react'
import { Document, Page, pdfjs } from 'react-pdf'
import { getFileExtension } from '../../api/universalDocuments'
import 'react-pdf/dist/Page/AnnotationLayer.css'
import 'react-pdf/dist/Page/TextLayer.css'

pdfjs.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url,
).toString()

type DocumentPreviewPanelProps = {
  file: File | null
  previewUrl: string | null
  documentName?: string | null
  fileExtension?: string | null
  rawText?: string | null
}

function resolveKind(extension: string): 'pdf' | 'image' | 'text' | 'docx' | 'xlsx' | 'other' | 'empty' {
  if (!extension) return 'empty'
  if (extension === '.pdf') return 'pdf'
  if (['.png', '.jpg', '.jpeg'].includes(extension)) return 'image'
  if (['.txt', '.csv'].includes(extension)) return 'text'
  if (extension === '.docx') return 'docx'
  if (extension === '.xlsx') return 'xlsx'
  return 'other'
}

export default function UniversalDocumentPreview({
  file,
  previewUrl,
  documentName,
  fileExtension,
  rawText,
}: DocumentPreviewPanelProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const [numPages, setNumPages] = useState(0)
  const [page, setPage] = useState(1)
  const [fitWidth, setFitWidth] = useState(420)
  const [textPreview, setTextPreview] = useState<string>('')

  const extension = useMemo(() => {
    if (file) return getFileExtension(file.name)
    if (fileExtension) {
      return fileExtension.startsWith('.') ? fileExtension.toLowerCase() : `.${fileExtension.toLowerCase()}`
    }
    if (documentName) return getFileExtension(documentName)
    return ''
  }, [file, fileExtension, documentName])

  const kind = useMemo(() => {
    if (!file && !previewUrl && !rawText) return 'empty'
    const resolved = resolveKind(extension)
    if (resolved === 'empty' && rawText) return 'text'
    if (resolved === 'empty' && previewUrl) return 'other'
    return resolved
  }, [extension, file, previewUrl, rawText])

  const title = file?.name || documentName || 'Document preview'

  useEffect(() => {
    const node = containerRef.current
    if (!node) return
    const update = () => setFitWidth(Math.max(280, Math.min(560, node.clientWidth - 32)))
    update()
    const observer = new ResizeObserver(update)
    observer.observe(node)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    setPage(1)
    setNumPages(0)
    setTextPreview('')

    if (file && kind === 'text') {
      void file.text().then((text) => setTextPreview(text))
      return
    }
    if (!file && kind === 'text' && rawText) {
      setTextPreview(rawText)
    }
  }, [file, kind, rawText])

  return (
    <aside className="udi-preview" aria-label="Document preview">
      <div className="udi-preview-head">
        <div>
          <h3>Document Preview</h3>
          <p>{file || documentName || previewUrl ? title : 'Upload a document to preview it here.'}</p>
        </div>
        {kind === 'pdf' && numPages > 0 ? (
          <div className="udi-preview-pager">
            <button
              type="button"
              className="udi-btn udi-btn-ghost"
              disabled={page <= 1}
              onClick={() => setPage((value) => Math.max(1, value - 1))}
            >
              Prev
            </button>
            <span>
              {page} / {numPages}
            </span>
            <button
              type="button"
              className="udi-btn udi-btn-ghost"
              disabled={page >= numPages}
              onClick={() => setPage((value) => Math.min(numPages, value + 1))}
            >
              Next
            </button>
          </div>
        ) : null}
      </div>

      <div className="udi-preview-body" ref={containerRef}>
        {kind === 'empty' ? (
          <div className="udi-preview-empty">
            <div className="udi-preview-sheet" aria-hidden />
            <p>No document selected</p>
          </div>
        ) : null}

        {kind === 'pdf' && previewUrl ? (
          <Document
            file={previewUrl}
            onLoadSuccess={({ numPages: count }) => setNumPages(count)}
            loading={<p className="udi-preview-loading">Loading PDF…</p>}
            error={<p className="udi-preview-loading">Unable to render PDF preview.</p>}
          >
            <Page pageNumber={page} width={fitWidth} renderTextLayer renderAnnotationLayer />
          </Document>
        ) : null}

        {kind === 'image' && previewUrl ? (
          <img className="udi-preview-image" src={previewUrl} alt={title} />
        ) : null}

        {kind === 'text' ? (
          <pre className="udi-preview-text">{textPreview || rawText || 'Reading file…'}</pre>
        ) : null}

        {kind === 'docx' || kind === 'xlsx' || kind === 'other' ? (
          <div className="udi-preview-fallback">
            <p>
              Native binary preview is limited for {extension.toUpperCase() || 'this'} files. After
              extraction, OCR text appears below when available.
            </p>
            {rawText ? <pre className="udi-preview-text">{rawText}</pre> : null}
            {previewUrl && kind === 'other' ? (
              <p className="udi-preview-loading">
                <a href={previewUrl} target="_blank" rel="noreferrer">
                  Open stored document
                </a>
              </p>
            ) : null}
          </div>
        ) : null}
      </div>
    </aside>
  )
}
