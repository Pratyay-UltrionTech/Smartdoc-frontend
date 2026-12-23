import { useEffect, useMemo, useRef, useState } from 'react'
import { Document, Page, pdfjs } from 'react-pdf'
import { downloadObjectUrl, getPiiExtension } from '../../api/pii'
import 'react-pdf/dist/Page/AnnotationLayer.css'
import 'react-pdf/dist/Page/TextLayer.css'

pdfjs.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url,
).toString()

type PiiDocumentViewerProps = {
  title: string
  subtitle?: string
  /** Local object URL for PDF / DOCX / TXT binary preview */
  fileUrl: string | null
  fileName?: string | null
  /** Plain-text fallback (TXT content, or DOCX extracted text) */
  textContent?: string | null
  emptyMessage?: string
  downloadLabel?: string
}

type Kind = 'empty' | 'pdf' | 'txt' | 'docx' | 'other'

function resolveKind(fileName: string | null | undefined, fileUrl: string | null, textContent?: string | null): Kind {
  if (!fileUrl && !textContent) return 'empty'
  const extension = getPiiExtension(fileName || '')
  if (extension === '.pdf') return 'pdf'
  if (extension === '.txt') return 'txt'
  if (extension === '.docx') return 'docx'
  if (textContent) return 'txt'
  if (fileUrl) return 'other'
  return 'empty'
}

export default function PiiDocumentViewer({
  title,
  subtitle,
  fileUrl,
  fileName,
  textContent = null,
  emptyMessage = 'Upload and analyze a document to preview it here.',
  downloadLabel = 'Download',
}: PiiDocumentViewerProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const [numPages, setNumPages] = useState(0)
  const [page, setPage] = useState(1)
  const [fitWidth, setFitWidth] = useState(420)
  const [textPreview, setTextPreview] = useState('')

  const kind = useMemo(
    () => resolveKind(fileName, fileUrl, textContent),
    [fileName, fileUrl, textContent],
  )

  useEffect(() => {
    const node = containerRef.current
    if (!node) return
    const update = () => setFitWidth(Math.max(260, Math.min(560, node.clientWidth - 28)))
    update()
    const observer = new ResizeObserver(update)
    observer.observe(node)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    setPage(1)
    setNumPages(0)
    setTextPreview('')

    if (kind === 'txt' && textContent != null) {
      setTextPreview(textContent)
      return
    }

    if (kind === 'txt' && fileUrl) {
      void fetch(fileUrl)
        .then((response) => response.text())
        .then(setTextPreview)
        .catch(() => setTextPreview('Unable to load text preview.'))
    }
  }, [kind, fileUrl, textContent])

  return (
    <section className="pii-doc-viewer" aria-label={title}>
      <div className="pii-doc-viewer-head">
        <div>
          <h2>{title}</h2>
          {subtitle ? <p>{subtitle}</p> : null}
        </div>
        <div className="pii-doc-viewer-actions">
          {kind === 'pdf' && numPages > 0 ? (
            <div className="pii-doc-pager">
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
          {fileUrl && fileName ? (
            <button
              type="button"
              className="udi-btn udi-btn-ghost"
              onClick={() => downloadObjectUrl(fileUrl, fileName)}
            >
              {downloadLabel}
            </button>
          ) : null}
        </div>
      </div>

      <div className="pii-doc-viewer-body" ref={containerRef}>
        {kind === 'empty' ? (
          <div className="pii-doc-empty">
            <p>{emptyMessage}</p>
          </div>
        ) : null}

        {kind === 'pdf' && fileUrl ? (
          <Document
            file={fileUrl}
            loading={<p className="pii-doc-empty">Loading PDF…</p>}
            error={<p className="pii-doc-empty">Unable to render this PDF.</p>}
            onLoadSuccess={({ numPages: total }) => setNumPages(total)}
          >
            <Page
              pageNumber={page}
              width={fitWidth}
              renderAnnotationLayer
              renderTextLayer
            />
          </Document>
        ) : null}

        {kind === 'txt' ? (
          <pre className="pii-doc-text">{textPreview || 'No text content.'}</pre>
        ) : null}

        {kind === 'docx' ? (
          <div className="pii-doc-fallback">
            <p>
              Word (.docx) files can be downloaded and opened in Word / Google Docs.
              A text preview is shown below when available.
            </p>
            {textContent ? <pre className="pii-doc-text">{textContent}</pre> : null}
            {!textContent && fileUrl ? (
              <p className="pii-doc-empty">Use Download to open the document.</p>
            ) : null}
          </div>
        ) : null}

        {kind === 'other' ? (
          <div className="pii-doc-fallback">
            <p>Preview is limited for this file type. Use Download to open it.</p>
          </div>
        ) : null}
      </div>
    </section>
  )
}
