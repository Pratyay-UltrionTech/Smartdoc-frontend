import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
  BATCH_DOCUMENT_TYPES,
  batchStatusClass,
  batchStatusLabel,
  deleteBatchUpload,
  fetchBatchJob,
  fetchJobUploads,
  formatBatchBytes,
  formatBatchTimestamp,
  retryBatchUpload,
  uploadBatchFiles,
  type BatchJob,
  type BatchUploadItem,
} from '../../api/batch'
import { fetchAuditLogs, type AuditLogItem } from '../../api/audit'
import { downloadUploadFiles } from './batchDownload'
import { downloadMetadataJson, exportBatchResults } from './batchExport'
import BatchProcessingTimeline from './BatchProcessingTimeline'
import BatchUploadModal from './BatchUploadModal'
import {
  buildProcessingTimeline,
  computeResultsSummary,
  describeAuditAction,
  EMPTY_RESULTS_FILTERS,
  filterResultsItems,
  formatSummaryDuration,
  readStoredPage,
  readStoredPageSize,
  storePage,
  storePageSize,
  type ResultsFilters,
} from './batchResultsUtils'
import { useBatchNotice } from './useBatchNotice'

function confidenceOf(item: BatchUploadItem): string {
  const raw = item.extraction_confidence ?? item.extracted_data?.extraction_confidence
  if (raw === undefined || raw === null || raw === '') return '—'
  return `${raw}%`
}

function pagesOf(item: BatchUploadItem): string {
  const raw = item.page_count ?? item.extracted_data?.page_count
  if (raw === undefined || raw === null || raw === '') return '—'
  return String(raw)
}

type TabKey = 'files' | 'audit'

export default function BatchUploadResultsPage() {
  const { jobId = '' } = useParams<{ jobId: string }>()
  const navigate = useNavigate()
  const searchRef = useRef<HTMLInputElement>(null)
  const { notice, showNotice, clearNotice } = useBatchNotice()

  const [job, setJob] = useState<BatchJob | null>(null)
  const [items, setItems] = useState<BatchUploadItem[]>([])
  const [auditItems, setAuditItems] = useState<AuditLogItem[]>([])
  const [loading, setLoading] = useState(true)
  const [auditLoading, setAuditLoading] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [showUpload, setShowUpload] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [tab, setTab] = useState<TabKey>('files')
  const [selected, setSelected] = useState<Record<string, boolean>>({})
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [filters, setFilters] = useState<ResultsFilters>(EMPTY_RESULTS_FILTERS)
  const [pageSize, setPageSize] = useState(() => readStoredPageSize())
  const [page, setPage] = useState(() => (jobId ? readStoredPage(jobId) : 1))
  const [exportOpen, setExportOpen] = useState(false)

  const pendingCount = useMemo(
    () => items.filter((item) => item.status === 'queued' || item.status === 'uploaded').length,
    [items],
  )

  const summary = useMemo(() => computeResultsSummary(items), [items])
  const filtered = useMemo(() => filterResultsItems(items, filters), [items, filters])

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize))
  const safePage = Math.min(page, totalPages)
  const pageItems = useMemo(() => {
    const start = (safePage - 1) * pageSize
    return filtered.slice(start, start + pageSize)
  }, [filtered, safePage, pageSize])

  const selectedItems = useMemo(
    () => items.filter((item) => selected[item.id]),
    [items, selected],
  )
  const selectedCount = selectedItems.length
  const selectedFailed = useMemo(
    () => selectedItems.filter((item) => item.status === 'failed'),
    [selectedItems],
  )
  const allPageSelected =
    pageItems.length > 0 && pageItems.every((item) => selected[item.id])

  const loadUploads = useCallback(async () => {
    if (!jobId) return
    const [jobResult, uploadResult] = await Promise.all([
      fetchBatchJob(jobId),
      fetchJobUploads(jobId),
    ])
    setJob(jobResult)
    setItems(uploadResult)
    setSelected((prev) => {
      const next: Record<string, boolean> = {}
      for (const item of uploadResult) {
        if (prev[item.id]) next[item.id] = true
      }
      return next
    })
  }, [jobId])

  const loadAudit = useCallback(async () => {
    if (!jobId) return
    setAuditLoading(true)
    try {
      const response = await fetchAuditLogs({
        page: 1,
        limit: 100,
        module: 'Batch Processing',
      })
      const filteredLogs = response.items.filter((item) => {
        const details = item.details || {}
        return String(details.job_id || '') === jobId
      })
      setAuditItems(filteredLogs)
    } catch {
      setAuditItems([])
    } finally {
      setAuditLoading(false)
    }
  }, [jobId])

  const load = useCallback(async () => {
    if (!jobId) {
      setError('Missing batch job id.')
      setLoading(false)
      return
    }
    try {
      await loadUploads()
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load results.')
    } finally {
      setLoading(false)
    }
  }, [jobId, loadUploads])

  useEffect(() => {
    setLoading(true)
    setPage(readStoredPage(jobId))
    void load()
  }, [jobId, load])

  useEffect(() => {
    if (tab === 'audit') void loadAudit()
  }, [tab, loadAudit])

  useEffect(() => {
    if (pendingCount === 0) return
    const timer = window.setInterval(() => {
      void loadUploads().catch(() => undefined)
    }, 2000)
    return () => window.clearInterval(timer)
  }, [pendingCount, loadUploads])

  useEffect(() => {
    storePage(jobId, safePage)
  }, [jobId, safePage])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'f') {
        event.preventDefault()
        searchRef.current?.focus()
      }
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'r') {
        event.preventDefault()
        setLoading(true)
        void load()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [load])

  function updateFilter<K extends keyof ResultsFilters>(key: K, value: ResultsFilters[K]) {
    setFilters((prev) => ({ ...prev, [key]: value }))
    setPage(1)
  }

  function toggleSelect(id: string) {
    setSelected((prev) => ({ ...prev, [id]: !prev[id] }))
  }

  function toggleSelectAllPage() {
    setSelected((prev) => {
      const next = { ...prev }
      const enable = !allPageSelected
      for (const item of pageItems) next[item.id] = enable
      return next
    })
  }

  function clearSelection() {
    setSelected({})
  }

  async function handleUpload(files: File[]) {
    if (!job) return
    setUploading(true)
    try {
      await uploadBatchFiles(job.id, files)
      showNotice('success', `Upload completed · ${files.length} file(s) queued.`)
      setShowUpload(false)
      await loadUploads()
    } catch (err) {
      showNotice('error', err instanceof Error ? err.message : 'Upload failed.')
    } finally {
      setUploading(false)
    }
  }

  async function handleDelete(item: BatchUploadItem) {
    if (!window.confirm(`Delete “${item.filename}”?`)) return
    setBusy(true)
    try {
      await deleteBatchUpload(item.id)
      showNotice('success', `Document deleted · ${item.filename}`)
      await loadUploads()
    } catch (err) {
      showNotice('error', err instanceof Error ? err.message : 'Delete failed.')
    } finally {
      setBusy(false)
    }
  }

  async function handleRetry(item: BatchUploadItem) {
    setBusy(true)
    showNotice('info', `Retry started · ${item.filename}`)
    try {
      await retryBatchUpload(item.id)
      showNotice('info', `Retry queued · ${item.filename}. Processing will continue shortly.`)
      await loadUploads()
    } catch (err) {
      showNotice('error', err instanceof Error ? err.message : 'Retry failed.')
    } finally {
      setBusy(false)
    }
  }

  async function handleBulkDelete() {
    if (!selectedCount) return
    if (!window.confirm(`Delete ${selectedCount} selected document(s)?`)) return
    setBusy(true)
    let ok = 0
    let fail = 0
    try {
      for (const item of selectedItems) {
        try {
          await deleteBatchUpload(item.id)
          ok += 1
        } catch {
          fail += 1
        }
      }
      if (fail === 0) showNotice('success', `Deleted ${ok} document(s).`)
      else showNotice('error', `Deleted ${ok} document(s); ${fail} failed.`)
      clearSelection()
      await loadUploads()
    } finally {
      setBusy(false)
    }
  }

  async function handleBulkRetry(targets: BatchUploadItem[]) {
    const failed = targets.filter((item) => item.status === 'failed')
    if (!failed.length) {
      showNotice('info', 'No failed documents to retry.')
      return
    }
    setBusy(true)
    showNotice('info', `Retry started · ${failed.length} document(s)`)
    let ok = 0
    let fail = 0
    for (const item of failed) {
      try {
        await retryBatchUpload(item.id)
        ok += 1
      } catch {
        fail += 1
      }
    }
    if (fail === 0) {
      showNotice('info', `Retry queued · ${ok} document(s). Processing will continue shortly.`)
    } else {
      showNotice('error', `Retry finished with errors · ${ok} queued, ${fail} failed`)
    }
    clearSelection()
    await loadUploads()
    setBusy(false)
  }

  function handleExport(format: 'csv' | 'xlsx' | 'json', source: BatchUploadItem[]) {
    try {
      exportBatchResults(source, job, format)
      showNotice('success', `Export completed · ${format.toUpperCase()}`)
      setExportOpen(false)
    } catch (err) {
      showNotice('error', err instanceof Error ? err.message : 'Export failed.')
    }
  }

  async function handleDownload(targets: BatchUploadItem[]) {
    setBusy(true)
    try {
      const result = await downloadUploadFiles(targets, {
        zipName: `${(job?.name || 'batch').replace(/\s+/g, '-')}-documents.zip`,
      })
      if (result.downloaded === 0) {
        showNotice('error', 'No stored files available for download.')
      } else {
        showNotice(
          'success',
          `Download started · ${result.downloaded} file(s)${
            result.skipped ? ` · ${result.skipped} skipped` : ''
          }`,
        )
      }
    } catch (err) {
      showNotice('error', err instanceof Error ? err.message : 'Download failed.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="batch-page">
      <div className="batch-toolbar">
        <div>
          <p className="batch-toolbar-title">
            {loading && !job ? 'Loading…' : job?.name || 'Batch Results'}
          </p>
          <p className="batch-toolbar-note">
            {job
              ? `${job.document_type} · Review uploaded documents and processing status.`
              : 'Review uploaded documents for this batch job.'}
          </p>
        </div>
        <div className="batch-toolbar-actions">
          <button
            type="button"
            className="udi-btn udi-btn-ghost"
            onClick={() => navigate('/batch-processing/upload')}
          >
            Back
          </button>
          <button
            type="button"
            className="udi-btn udi-btn-ghost"
            disabled={loading || busy}
            onClick={() => {
              setLoading(true)
              void load()
              if (tab === 'audit') void loadAudit()
            }}
          >
            Refresh
          </button>
          <button
            type="button"
            className="udi-btn udi-btn-ghost"
            disabled={!items.some((item) => item.status === 'failed') || busy}
            onClick={() => void handleBulkRetry(items)}
          >
            Retry Failed (Batch)
          </button>
          <button
            type="button"
            className="udi-btn udi-btn-ghost"
            disabled={!items.length || busy}
            onClick={() => void handleDownload(items)}
          >
            Download All
          </button>
          <button
            type="button"
            className="udi-btn udi-btn-primary"
            disabled={!job}
            onClick={() => setShowUpload(true)}
          >
            Upload New Documents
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

      <section className="an-cards batch-cards batch-dash-cards" aria-label="Batch results summary">
        <article className="an-card">
          <p className="an-card-label">Total Documents</p>
          <p className="an-card-value">{loading ? '…' : summary.total}</p>
        </article>
        <article className="an-card">
          <p className="an-card-label">Successful</p>
          <p className="an-card-value">{loading ? '…' : summary.successful}</p>
        </article>
        <article className="an-card">
          <p className="an-card-label">Failed</p>
          <p className="an-card-value">{loading ? '…' : summary.failed}</p>
        </article>
        <article className="an-card">
          <p className="an-card-label">Queued</p>
          <p className="an-card-value">{loading ? '…' : summary.queued}</p>
        </article>
        <article className="an-card">
          <p className="an-card-label">Average Confidence</p>
          <p className="an-card-value an-card-value-sm">
            {loading
              ? '…'
              : summary.averageConfidence !== null
                ? `${summary.averageConfidence}%`
                : '—'}
          </p>
        </article>
        <article className="an-card">
          <p className="an-card-label">Avg Processing Time</p>
          <p className="an-card-value an-card-value-sm">
            {loading ? '…' : formatSummaryDuration(summary.averageProcessingSeconds)}
          </p>
        </article>
        <article className="an-card">
          <p className="an-card-label">Total Pages Processed</p>
          <p className="an-card-value">{loading ? '…' : summary.totalPages}</p>
        </article>
        <article className="an-card">
          <p className="an-card-label">Total File Size</p>
          <p className="an-card-value an-card-value-sm">
            {loading ? '…' : formatBatchBytes(summary.totalFileSize)}
          </p>
        </article>
      </section>

      <div className="uan-tabs batch-tabs" role="tablist" aria-label="Results sections">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'files'}
          className={`uan-tab${tab === 'files' ? ' active' : ''}`}
          onClick={() => setTab('files')}
        >
          Uploaded Files
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'audit'}
          className={`uan-tab${tab === 'audit' ? ' active' : ''}`}
          onClick={() => setTab('audit')}
        >
          Audit Log
        </button>
      </div>

      {tab === 'files' ? (
        <section className="an-panel batch-table-panel">
          <div className="batch-panel-head">
            <div>
              <h3>Uploaded Files</h3>
              <p>
                {loading
                  ? 'Loading…'
                  : `${filtered.length} of ${items.length} file${items.length === 1 ? '' : 's'}${
                      pendingCount ? ` · ${pendingCount} in progress` : ''
                    }`}
              </p>
            </div>
          </div>

          <div className="batch-filters batch-results-filters">
            <label className="batch-field">
              <span>Search</span>
              <input
                ref={searchRef}
                type="search"
                placeholder="File name, reference, fields, status…"
                value={filters.search}
                onChange={(event) => updateFilter('search', event.target.value)}
                aria-label="Search uploaded documents"
              />
            </label>
            <label className="batch-field">
              <span>Status</span>
              <select
                value={filters.status}
                onChange={(event) => updateFilter('status', event.target.value)}
              >
                <option value="all">All</option>
                <option value="queued">Queued</option>
                <option value="uploaded">Processing</option>
                <option value="extracted">Extracted</option>
                <option value="failed">Failed</option>
              </select>
            </label>
            <label className="batch-field">
              <span>Document Type</span>
              <select
                value={filters.documentType}
                onChange={(event) => updateFilter('documentType', event.target.value)}
              >
                <option value="all">All</option>
                {BATCH_DOCUMENT_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            </label>
            <label className="batch-field">
              <span>Confidence Min</span>
              <input
                type="number"
                min={0}
                max={100}
                value={filters.confidenceMin}
                onChange={(event) => updateFilter('confidenceMin', event.target.value)}
              />
            </label>
            <label className="batch-field">
              <span>Confidence Max</span>
              <input
                type="number"
                min={0}
                max={100}
                value={filters.confidenceMax}
                onChange={(event) => updateFilter('confidenceMax', event.target.value)}
              />
            </label>
            <label className="batch-field">
              <span>Upload From</span>
              <input
                type="date"
                value={filters.uploadDateFrom}
                onChange={(event) => updateFilter('uploadDateFrom', event.target.value)}
              />
            </label>
            <label className="batch-field">
              <span>Upload To</span>
              <input
                type="date"
                value={filters.uploadDateTo}
                onChange={(event) => updateFilter('uploadDateTo', event.target.value)}
              />
            </label>
            <label className="batch-field">
              <span>Processed From</span>
              <input
                type="date"
                value={filters.processedDateFrom}
                onChange={(event) => updateFilter('processedDateFrom', event.target.value)}
              />
            </label>
            <label className="batch-field">
              <span>Processed To</span>
              <input
                type="date"
                value={filters.processedDateTo}
                onChange={(event) => updateFilter('processedDateTo', event.target.value)}
              />
            </label>
            <div className="batch-filter-toggles" role="group" aria-label="Quick filters">
              <label>
                <input
                  type="checkbox"
                  checked={filters.onlyFailed}
                  onChange={(event) => updateFilter('onlyFailed', event.target.checked)}
                />
                Only Failed
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={filters.onlySuccessful}
                  onChange={(event) => updateFilter('onlySuccessful', event.target.checked)}
                />
                Only Successful
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={filters.onlyQueued}
                  onChange={(event) => updateFilter('onlyQueued', event.target.checked)}
                />
                Only Queued
              </label>
            </div>
          </div>

          {selectedCount > 0 ? (
            <div className="batch-bulk-toolbar" role="toolbar" aria-label="Bulk actions">
              <span>
                {selectedCount} selected
              </span>
              <button
                type="button"
                className="udi-btn udi-btn-ghost"
                disabled={busy}
                onClick={() => void handleBulkDelete()}
              >
                Delete Selected
              </button>
              <button
                type="button"
                className="udi-btn udi-btn-ghost"
                disabled={busy || selectedFailed.length === 0}
                onClick={() => void handleBulkRetry(selectedItems)}
              >
                Retry Failed
              </button>
              <button
                type="button"
                className="udi-btn udi-btn-ghost"
                disabled={busy}
                onClick={() => {
                  downloadMetadataJson(selectedItems, job)
                  showNotice('success', 'Metadata download completed.')
                }}
              >
                Download Metadata
              </button>
              <div className="batch-export-wrap">
                <button
                  type="button"
                  className="udi-btn udi-btn-ghost"
                  onClick={() => setExportOpen((open) => !open)}
                >
                  Export Results
                </button>
                {exportOpen ? (
                  <div className="batch-export-menu" role="menu">
                    <button type="button" role="menuitem" onClick={() => handleExport('csv', selectedItems)}>
                      CSV
                    </button>
                    <button type="button" role="menuitem" onClick={() => handleExport('xlsx', selectedItems)}>
                      Excel (.xlsx)
                    </button>
                    <button type="button" role="menuitem" onClick={() => handleExport('json', selectedItems)}>
                      JSON
                    </button>
                  </div>
                ) : null}
              </div>
              <button
                type="button"
                className="udi-btn udi-btn-ghost"
                disabled={busy}
                onClick={() => void handleDownload(selectedItems)}
              >
                Download Originals
              </button>
              <button type="button" className="udi-btn udi-btn-ghost" onClick={clearSelection}>
                Clear Selection
              </button>
            </div>
          ) : null}

          {loading ? (
            <div className="udi-skeleton-list" aria-hidden>
              <div className="udi-skeleton-row" />
              <div className="udi-skeleton-row" />
              <div className="udi-skeleton-row" />
            </div>
          ) : items.length === 0 ? (
            <div className="batch-extract-empty">
              <p>No documents uploaded yet.</p>
              <button
                type="button"
                className="udi-btn udi-btn-primary"
                onClick={() => setShowUpload(true)}
                disabled={!job}
              >
                Upload Documents
              </button>
            </div>
          ) : filtered.length === 0 ? (
            <div className="batch-extract-empty">
              <p>No documents match the current search and filters.</p>
              <button
                type="button"
                className="udi-btn udi-btn-ghost"
                onClick={() => {
                  setFilters(EMPTY_RESULTS_FILTERS)
                  setPage(1)
                }}
              >
                Clear Filters
              </button>
            </div>
          ) : (
            <>
              <div className="batch-table-scroll">
                <table className="an-table" aria-label="Uploaded batch documents">
                  <thead>
                    <tr>
                      <th scope="col">
                        <input
                          type="checkbox"
                          checked={allPageSelected}
                          onChange={toggleSelectAllPage}
                          aria-label="Select all documents on this page"
                        />
                      </th>
                      <th scope="col">File Name</th>
                      <th scope="col">Uploaded Time</th>
                      <th scope="col">Status</th>
                      <th scope="col">Confidence</th>
                      <th scope="col">Pages</th>
                      <th scope="col">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pageItems.map((item) => {
                      const expanded = expandedId === item.id
                      return (
                        <Fragment key={item.id}>
                          <tr>
                            <td>
                              <input
                                type="checkbox"
                                checked={Boolean(selected[item.id])}
                                onChange={() => toggleSelect(item.id)}
                                aria-label={`Select ${item.filename}`}
                              />
                            </td>
                            <td>{item.filename}</td>
                            <td>{formatBatchTimestamp(item.created_at)}</td>
                            <td>
                              <span className={`batch-status ${batchStatusClass(item.status)}`}>
                                {batchStatusLabel(item.status)}
                              </span>
                            </td>
                            <td>{confidenceOf(item)}</td>
                            <td>{pagesOf(item)}</td>
                            <td>
                              <div className="batch-row-actions">
                                <button
                                  type="button"
                                  className="udi-btn udi-btn-ghost"
                                  aria-expanded={expanded}
                                  onClick={() =>
                                    setExpandedId((prev) => (prev === item.id ? null : item.id))
                                  }
                                >
                                  Timeline
                                </button>
                                <button
                                  type="button"
                                  className="udi-btn udi-btn-ghost"
                                  onClick={() => {
                                    storePage(jobId, safePage)
                                    navigate(
                                      `/batch-processing/upload/results/${jobId}/document/${item.id}`,
                                    )
                                  }}
                                >
                                  View
                                </button>
                                <button
                                  type="button"
                                  className="udi-btn udi-btn-ghost"
                                  disabled={busy || !item.has_file}
                                  onClick={() => void handleDownload([item])}
                                >
                                  Download
                                </button>
                                {item.status === 'failed' ? (
                                  <button
                                    type="button"
                                    className="udi-btn udi-btn-ghost"
                                    disabled={busy}
                                    onClick={() => void handleRetry(item)}
                                  >
                                    Retry
                                  </button>
                                ) : null}
                                <button
                                  type="button"
                                  className="udi-btn udi-btn-ghost"
                                  disabled={busy}
                                  onClick={() => void handleDelete(item)}
                                >
                                  Delete
                                </button>
                              </div>
                            </td>
                          </tr>
                          {expanded ? (
                            <tr className="batch-job-stats-row">
                              <td colSpan={7}>
                                <BatchProcessingTimeline
                                  steps={buildProcessingTimeline(item)}
                                  compact
                                />
                              </td>
                            </tr>
                          ) : null}
                        </Fragment>
                      )
                    })}
                  </tbody>
                </table>
              </div>

              {filtered.length > pageSize || items.length > 25 ? (
                <div className="batch-pagination" role="navigation" aria-label="Results pagination">
                  <label className="batch-field batch-page-size">
                    <span>Per page</span>
                    <select
                      value={pageSize}
                      onChange={(event) => {
                        const next = Number(event.target.value)
                        setPageSize(next)
                        storePageSize(next)
                        setPage(1)
                      }}
                    >
                      <option value={25}>25</option>
                      <option value={50}>50</option>
                      <option value={100}>100</option>
                    </select>
                  </label>
                  <div className="batch-pagination-controls">
                    <button
                      type="button"
                      className="udi-btn udi-btn-ghost"
                      disabled={safePage <= 1}
                      onClick={() => setPage((prev) => Math.max(1, prev - 1))}
                    >
                      Previous
                    </button>
                    <span>
                      Page {safePage} of {totalPages}
                    </span>
                    <button
                      type="button"
                      className="udi-btn udi-btn-ghost"
                      disabled={safePage >= totalPages}
                      onClick={() => setPage((prev) => Math.min(totalPages, prev + 1))}
                    >
                      Next
                    </button>
                  </div>
                </div>
              ) : null}
            </>
          )}
        </section>
      ) : (
        <section className="an-panel batch-table-panel">
          <div className="batch-panel-head">
            <div>
              <h3>Audit Log</h3>
              <p>Operational events for this batch job</p>
            </div>
          </div>
          {auditLoading ? (
            <div className="udi-skeleton-list" aria-hidden>
              <div className="udi-skeleton-row" />
              <div className="udi-skeleton-row" />
            </div>
          ) : auditItems.length === 0 ? (
            <div className="batch-extract-empty">
              <p>No processing history / audit events for this job yet.</p>
            </div>
          ) : (
            <div className="batch-table-scroll">
              <table className="an-table" aria-label="Batch job audit log">
                <thead>
                  <tr>
                    <th scope="col">Timestamp</th>
                    <th scope="col">User</th>
                    <th scope="col">Action</th>
                    <th scope="col">Description</th>
                    <th scope="col">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {auditItems.map((item) => (
                    <tr key={item.id}>
                      <td>{formatBatchTimestamp(item.timestamp)}</td>
                      <td>{item.user_email || item.user_id || '—'}</td>
                      <td>
                        <span className="audit-action-chip">{item.action}</span>
                      </td>
                      <td>
                        {describeAuditAction(item.action)}
                        {item.document_name ? ` · ${item.document_name}` : ''}
                        {item.details?.triggered_by
                          ? ` · ${String(item.details.triggered_by) === 'manual' ? 'Manual run' : 'Scheduled run'}`
                          : ''}
                      </td>
                      <td>{item.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {showUpload && job ? (
        <BatchUploadModal
          job={job}
          uploading={uploading}
          onClose={() => {
            if (!uploading) setShowUpload(false)
          }}
          onUpload={handleUpload}
        />
      ) : null}
    </div>
  )
}
