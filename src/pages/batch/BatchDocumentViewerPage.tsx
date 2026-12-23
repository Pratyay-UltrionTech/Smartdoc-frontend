import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
  batchStatusClass,
  batchStatusLabel,
  deleteBatchUpload,
  fetchBatchJob,
  fetchBatchUploadDetail,
  fetchBatchUploadFileObjectUrl,
  fetchJobUploads,
  formatBatchTimestamp,
  humanizeBatchField,
  retryBatchUpload,
  type BatchJob,
  type BatchUploadItem,
} from '../../api/batch'
import BatchProcessingTimeline from './BatchProcessingTimeline'
import { buildProcessingTimeline } from './batchResultsUtils'
import { useBatchNotice } from './useBatchNotice'

function fileExtension(name: string): string {
  const idx = name.lastIndexOf('.')
  return idx >= 0 ? name.slice(idx).toLowerCase() : ''
}

type PreviewKind = 'pdf' | 'image' | 'txt' | 'docx' | 'none'

function resolvePreviewKind(filename: string, contentType: string): PreviewKind {
  const ext = fileExtension(filename)
  const type = (contentType || '').toLowerCase()
  if (ext === '.pdf' || type.includes('pdf')) return 'pdf'
  if (['.png', '.jpg', '.jpeg'].includes(ext) || type.startsWith('image/')) return 'image'
  if (ext === '.txt' || type.startsWith('text/')) return 'txt'
  if (ext === '.docx' || type.includes('wordprocessingml')) return 'docx'
  return 'none'
}

function summaryValue(
  detail: BatchUploadItem | null,
  ...keys: string[]
): string {
  if (!detail) return '—'
  const data = detail.extracted_data || {}
  for (const key of keys) {
    const value = data[key]
    if (value !== undefined && value !== null && String(value).trim() !== '') {
      return String(value)
    }
  }
  return '—'
}

export default function BatchDocumentViewerPage() {
  const { jobId = '', uploadId = '' } = useParams<{ jobId: string; uploadId: string }>()
  const navigate = useNavigate()

  const [job, setJob] = useState<BatchJob | null>(null)
  const [uploads, setUploads] = useState<BatchUploadItem[]>([])
  const [detail, setDetail] = useState<BatchUploadItem | null>(null)
  const [objectUrl, setObjectUrl] = useState<string | null>(null)
  const [textContent, setTextContent] = useState<string | null>(null)
  const [zoom, setZoom] = useState(1)
  const [loading, setLoading] = useState(true)
  const [fileLoading, setFileLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const { notice, showNotice, clearNotice } = useBatchNotice()
  const [retrying, setRetrying] = useState(false)

  const currentIndex = useMemo(
    () => uploads.findIndex((item) => item.id === uploadId),
    [uploads, uploadId],
  )

  const previewKind = useMemo(
    () => resolvePreviewKind(detail?.filename || '', detail?.content_type || ''),
    [detail],
  )

  const extractedEntries = useMemo(() => {
    const data = detail?.extracted_data || {}
    return Object.entries(data)
  }, [detail])

  const timeline = useMemo(
    () => (detail ? buildProcessingTimeline(detail) : []),
    [detail],
  )

  const loadShell = useCallback(async () => {
    if (!jobId || !uploadId) {
      setError('Missing document identifiers.')
      setLoading(false)
      return
    }
    try {
      const [jobResult, uploadResult, detailResult] = await Promise.all([
        fetchBatchJob(jobId),
        fetchJobUploads(jobId),
        fetchBatchUploadDetail(uploadId),
      ])
      if (detailResult.job_id && detailResult.job_id !== jobId) {
        throw new Error('This document does not belong to the selected batch job.')
      }
      setJob(jobResult)
      setUploads(uploadResult)
      setDetail(detailResult)
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load document.')
    } finally {
      setLoading(false)
    }
  }, [jobId, uploadId])

  const loadFile = useCallback(async (id: string, hasFile: boolean | undefined) => {
    setFileLoading(true)
    setTextContent(null)
    setObjectUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev)
      return null
    })
    if (!hasFile) {
      setFileLoading(false)
      return
    }
    try {
      const file = await fetchBatchUploadFileObjectUrl(id)
      setObjectUrl(file.objectUrl)
      const kind = resolvePreviewKind(file.filename, file.contentType)
      if (kind === 'txt') {
        const text = await fetch(file.objectUrl).then((response) => response.text())
        setTextContent(text)
      }
    } catch {
      // Preview unavailable — leave empty state.
    } finally {
      setFileLoading(false)
    }
  }, [])

  useEffect(() => {
    setLoading(true)
    setZoom(1)
    void loadShell()
  }, [loadShell])

  useEffect(() => {
    if (!detail) return
    void loadFile(detail.id, detail.has_file)
  }, [detail?.id, detail?.has_file, loadFile])

  useEffect(() => {
    return () => {
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [objectUrl])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      const typing =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      if (typing) return

      if (event.key === 'ArrowLeft') {
        event.preventDefault()
        if (currentIndex > 0) {
          const prev = uploads[currentIndex - 1]
          if (prev) navigate(`/batch-processing/upload/results/${jobId}/document/${prev.id}`)
        }
      } else if (event.key === 'ArrowRight') {
        event.preventDefault()
        if (currentIndex >= 0 && currentIndex < uploads.length - 1) {
          const next = uploads[currentIndex + 1]
          if (next) navigate(`/batch-processing/upload/results/${jobId}/document/${next.id}`)
        }
      } else if (event.key === 'Escape') {
        event.preventDefault()
        navigate(`/batch-processing/upload/results/${jobId}`)
      } else if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'r') {
        event.preventDefault()
        void handleRefresh()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [currentIndex, uploads, jobId, navigate])

  async function handleRefresh() {
    setLoading(true)
    clearNotice()
    await loadShell()
    if (detail?.id) {
      await loadFile(detail.id, detail.has_file)
    }
  }

  async function handleDelete() {
    if (!detail) return
    if (!window.confirm(`Delete “${detail.filename}”?`)) return
    try {
      await deleteBatchUpload(detail.id)
      showNotice('success', 'Document deleted')
      navigate(`/batch-processing/upload/results/${jobId}`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete failed.')
    }
  }

  async function handleRetry() {
    if (!detail || detail.status !== 'failed') return
    setRetrying(true)
    showNotice('info', `Retry started · ${detail.filename}`)
    try {
      await retryBatchUpload(detail.id)
      showNotice('info', `Retry queued · ${detail.filename}. Processing will continue shortly.`)
      await loadShell()
    } catch (err) {
      showNotice('error', err instanceof Error ? err.message : 'Retry failed.')
    } finally {
      setRetrying(false)
    }
  }

  function goToSibling(offset: number) {
    if (currentIndex < 0) return
    const next = uploads[currentIndex + offset]
    if (!next) return
    navigate(`/batch-processing/upload/results/${jobId}/document/${next.id}`)
  }

  function handleDownload() {
    if (!objectUrl || !detail) return
    const anchor = document.createElement('a')
    anchor.href = objectUrl
    anchor.download = detail.filename
    anchor.click()
  }

  function handleOpenTab() {
    if (!objectUrl) return
    window.open(objectUrl, '_blank', 'noopener,noreferrer')
  }

  return (
    <div className="batch-page batch-viewer-page">
      <div className="batch-toolbar">
        <div>
          <p className="batch-toolbar-title">{detail?.filename || 'Document Viewer'}</p>
          <p className="batch-toolbar-note">
            {job ? `${job.name} · ${job.document_type}` : 'Batch document details and preview'}
          </p>
        </div>
        <div className="batch-toolbar-actions">
          <button
            type="button"
            className="udi-btn udi-btn-ghost"
            onClick={() => navigate(`/batch-processing/upload/results/${jobId}`)}
          >
            Back to Results
          </button>
          <button
            type="button"
            className="udi-btn udi-btn-ghost"
            disabled={currentIndex <= 0}
            onClick={() => goToSibling(-1)}
          >
            Previous Document
          </button>
          <button
            type="button"
            className="udi-btn udi-btn-ghost"
            disabled={currentIndex < 0 || currentIndex >= uploads.length - 1}
            onClick={() => goToSibling(1)}
            aria-label="Next document"
          >
            Next Document
          </button>
          <button
            type="button"
            className="udi-btn udi-btn-ghost"
            disabled={loading}
            onClick={() => void handleRefresh()}
            aria-label="Refresh document"
          >
            Refresh
          </button>
          {detail?.status === 'failed' ? (
            <button
              type="button"
              className="udi-btn udi-btn-ghost"
              disabled={retrying}
              onClick={() => void handleRetry()}
            >
              Retry
            </button>
          ) : null}
          <button
            type="button"
            className="udi-btn udi-btn-ghost"
            disabled={loading || retrying || !detail}
            onClick={() => void handleDelete()}
            aria-label="Delete document"
          >
            Delete
          </button>
        </div>
      </div>

      {notice ? (
        <p className={`batch-notice ${notice.tone}`} role="status">
          {notice.message}
          <button type="button" className="batch-notice-dismiss" onClick={clearNotice} aria-label="Dismiss">
            ×
          </button>
        </p>
      ) : null}
      {error ? (
        <p className="batch-notice error" role="alert">
          {error}
        </p>
      ) : null}

      {loading && !detail ? (
        <div className="udi-skeleton-list" aria-hidden>
          <div className="udi-skeleton-row" />
          <div className="udi-skeleton-row" />
          <div className="udi-skeleton-row" />
        </div>
      ) : (
        <div className="batch-viewer-layout">
          <aside className="an-panel batch-viewer-side">
            <div className="batch-panel-head">
              <div>
                <h3>Document Summary</h3>
                <p>Metadata and extraction overview</p>
              </div>
            </div>

            <dl className="batch-summary-list">
              <div>
                <dt>File Name</dt>
                <dd>{detail?.filename || '—'}</dd>
              </div>
              <div>
                <dt>Document Type</dt>
                <dd>{detail?.document_type || '—'}</dd>
              </div>
              <div>
                <dt>Processing Status</dt>
                <dd>
                  {detail ? (
                    <span className={`batch-status ${batchStatusClass(detail.status)}`}>
                      {batchStatusLabel(detail.status)}
                    </span>
                  ) : (
                    '—'
                  )}
                </dd>
              </div>
              <div>
                <dt>Confidence</dt>
                <dd>
                  {detail?.extraction_confidence != null ||
                  detail?.extracted_data?.extraction_confidence != null
                    ? `${detail.extraction_confidence ?? detail.extracted_data?.extraction_confidence}%`
                    : '—'}
                </dd>
              </div>
              <div>
                <dt>Uploaded Time</dt>
                <dd>{formatBatchTimestamp(detail?.created_at)}</dd>
              </div>
              <div>
                <dt>Processed Time</dt>
                <dd>
                  {formatBatchTimestamp(
                    typeof detail?.extracted_data?.processed_at === 'string'
                      ? detail.extracted_data.processed_at
                      : undefined,
                  )}
                </dd>
              </div>
              <div>
                <dt>Reference ID</dt>
                <dd>{summaryValue(detail, 'reference_id', 'policy_number', 'audit_id', 'account_number')}</dd>
              </div>
              <div>
                <dt>Language</dt>
                <dd>{summaryValue(detail, 'language')}</dd>
              </div>
              <div>
                <dt>Category</dt>
                <dd>{summaryValue(detail, 'category', 'document_type')}</dd>
              </div>
              <div>
                <dt>Page Count</dt>
                <dd>
                  {detail?.page_count != null || detail?.extracted_data?.page_count != null
                    ? String(detail.page_count ?? detail.extracted_data?.page_count)
                    : '—'}
                </dd>
              </div>
            </dl>

            <div className="batch-panel-head">
              <div>
                <h3>Processing Timeline</h3>
                <p>Document lifecycle steps</p>
              </div>
            </div>
            {detail ? <BatchProcessingTimeline steps={timeline} /> : null}

            <div className="batch-panel-head">
              <div>
                <h3>Extracted Fields</h3>
                <p>All keys from extracted_data</p>
              </div>
            </div>

            {extractedEntries.length === 0 ? (
              <div className="batch-extract-empty">
                <p>
                  {detail?.status === 'extracted'
                    ? 'No extracted fields available.'
                    : `Extraction not ready (${batchStatusLabel(detail?.status || 'queued')}).`}
                </p>
              </div>
            ) : (
              <div className="batch-table-scroll">
                <table className="an-table" aria-label="Extracted fields">
                  <thead>
                    <tr>
                      <th scope="col">Field</th>
                      <th scope="col">Value</th>
                    </tr>
                  </thead>
                  <tbody>
                    {extractedEntries.map(([field, value]) => (
                      <tr key={field}>
                        <td className="batch-field-key">{humanizeBatchField(field)}</td>
                        <td>{value === null || value === undefined ? '—' : String(value)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </aside>

          <section className="an-panel batch-viewer-main">
            <div className="batch-viewer-toolbar">
              <strong className="batch-viewer-filename">{detail?.filename || 'Document'}</strong>
              <div className="batch-toolbar-actions">
                <button
                  type="button"
                  className="udi-btn udi-btn-ghost"
                  onClick={() => setZoom((value) => Math.min(2.5, Number((value + 0.1).toFixed(2))))}
                >
                  Zoom In
                </button>
                <button
                  type="button"
                  className="udi-btn udi-btn-ghost"
                  onClick={() => setZoom((value) => Math.max(0.5, Number((value - 0.1).toFixed(2))))}
                >
                  Zoom Out
                </button>
                <button type="button" className="udi-btn udi-btn-ghost" onClick={() => setZoom(1)}>
                  Reset Zoom
                </button>
                <button
                  type="button"
                  className="udi-btn udi-btn-ghost"
                  disabled={!objectUrl}
                  onClick={handleDownload}
                >
                  Download
                </button>
                <button
                  type="button"
                  className="udi-btn udi-btn-ghost"
                  disabled={!objectUrl}
                  onClick={handleOpenTab}
                >
                  Open in New Tab
                </button>
              </div>
            </div>

            <div className="batch-viewer-canvas">
              {fileLoading ? (
                <div className="batch-extract-empty">
                  <p>Loading preview…</p>
                </div>
              ) : null}

              {!fileLoading && !objectUrl ? (
                <div className="batch-extract-empty">
                  <p>Preview not available.</p>
                </div>
              ) : null}

              {!fileLoading && objectUrl && previewKind === 'pdf' ? (
                <iframe
                  title={detail?.filename || 'PDF preview'}
                  src={objectUrl}
                  className="batch-viewer-frame"
                  style={{ transform: `scale(${zoom})`, transformOrigin: 'top center' }}
                />
              ) : null}

              {!fileLoading && objectUrl && previewKind === 'image' ? (
                <div className="batch-viewer-image-wrap">
                  <img
                    src={objectUrl}
                    alt={detail?.filename || 'Document'}
                    style={{ transform: `scale(${zoom})`, transformOrigin: 'top center' }}
                  />
                </div>
              ) : null}

              {!fileLoading && objectUrl && previewKind === 'txt' ? (
                <pre
                  className="batch-viewer-text"
                  style={{ fontSize: `${Math.round(14 * zoom)}px` }}
                >
                  {textContent || 'No text content.'}
                </pre>
              ) : null}

              {!fileLoading && objectUrl && previewKind === 'docx' ? (
                <div className="batch-extract-empty">
                  <p>
                    Word (.docx) preview is limited. Use Download or Open in New Tab to view the
                    file.
                  </p>
                </div>
              ) : null}

              {!fileLoading && objectUrl && previewKind === 'none' ? (
                <div className="batch-extract-empty">
                  <p>Preview not available.</p>
                </div>
              ) : null}
            </div>
          </section>
        </div>
      )}
    </div>
  )
}
