import { Fragment, useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  BATCH_DOCUMENT_TYPES,
  batchFrequencyLabel,
  deleteBatchJob,
  fetchBatchJobs,
  fetchBatchRuns,
  fetchBatchUploads,
  formatBatchTimestamp,
  uploadBatchFiles,
  type BatchJob,
  type BatchRun,
  type BatchUploadItem,
} from '../../api/batch'
import {
  buildRecentActivity,
  computeAllJobStats,
  computeDashboardStats,
  formatDurationSeconds,
  formatRelativeTime,
  pipelineStatusClass,
  type BatchJobPipelineStatus,
  type BatchJobStats,
} from './batchAnalytics'
import BatchJobDetailsDrawer from './BatchJobDetailsDrawer'
import BatchUploadModal from './BatchUploadModal'

type SortKey =
  | 'name'
  | 'created_at'
  | 'updated_at'
  | 'uploaded'
  | 'progress'
  | 'confidence'

type SortDir = 'asc' | 'desc'

function scheduleLabel(job: BatchJob): string {
  return `${batchFrequencyLabel(job.frequency)} · ${job.time} IST`
}

function ProgressCell({ stats }: { stats: BatchJobStats }) {
  if (stats.total === 0) {
    return <span className="batch-progress-empty">No documents uploaded</span>
  }
  return (
    <div className="batch-progress" title={`${stats.processed} / ${stats.total} processed`}>
      <div className="batch-progress-track" aria-hidden>
        <div className="batch-progress-fill" style={{ width: `${stats.progressPercent}%` }} />
      </div>
      <span className="batch-progress-label">{stats.progressPercent}%</span>
    </div>
  )
}

export default function BatchUploadPage() {
  const navigate = useNavigate()

  const [jobs, setJobs] = useState<BatchJob[]>([])
  const [uploads, setUploads] = useState<BatchUploadItem[]>([])
  const [runs, setRuns] = useState<BatchRun[]>([])
  const [loading, setLoading] = useState(true)
  const [uploading, setUploading] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [uploadJob, setUploadJob] = useState<BatchJob | null>(null)
  const [drawerJob, setDrawerJob] = useState<BatchJob | null>(null)
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({})
  const [notice, setNotice] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const [statusFilter, setStatusFilter] = useState<'all' | BatchJobPipelineStatus>('all')
  const [typeFilter, setTypeFilter] = useState('all')
  const [enabledFilter, setEnabledFilter] = useState<'all' | 'enabled' | 'disabled'>('all')
  const [search, setSearch] = useState('')
  const [sortKey, setSortKey] = useState<SortKey>('updated_at')
  const [sortDir, setSortDir] = useState<SortDir>('desc')

  const loadDashboard = useCallback(async () => {
    try {
      const [jobsResult, uploadsResult, runsResult] = await Promise.all([
        fetchBatchJobs(),
        fetchBatchUploads(),
        fetchBatchRuns(100),
      ])
      setJobs(jobsResult)
      setUploads(uploadsResult)
      setRuns(runsResult)
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load batch dashboard.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadDashboard()
  }, [loadDashboard])

  const jobStats = useMemo(() => computeAllJobStats(jobs, uploads), [jobs, uploads])
  const dashboard = useMemo(
    () => computeDashboardStats(jobs, uploads, jobStats),
    [jobs, uploads, jobStats],
  )
  const activity = useMemo(
    () => buildRecentActivity(jobs, uploads, runs, 10),
    [jobs, uploads, runs],
  )

  const filteredJobs = useMemo(() => {
    const query = search.trim().toLowerCase()
    const list = jobs.filter((job) => {
      const stats = jobStats[job.id]
      if (statusFilter !== 'all' && stats?.pipelineStatus !== statusFilter) return false
      if (typeFilter !== 'all' && job.document_type !== typeFilter) return false
      if (enabledFilter === 'enabled' && !job.enabled) return false
      if (enabledFilter === 'disabled' && job.enabled) return false
      if (query && !job.name.toLowerCase().includes(query)) return false
      return true
    })

    const dir = sortDir === 'asc' ? 1 : -1
    list.sort((a, b) => {
      const statsA = jobStats[a.id]
      const statsB = jobStats[b.id]
      let cmp = 0
      switch (sortKey) {
        case 'name':
          cmp = a.name.localeCompare(b.name)
          break
        case 'created_at':
          cmp = Date.parse(a.created_at || '') - Date.parse(b.created_at || '')
          break
        case 'updated_at':
          cmp = Date.parse(a.updated_at || '') - Date.parse(b.updated_at || '')
          break
        case 'uploaded':
          cmp = (statsA?.total || 0) - (statsB?.total || 0)
          break
        case 'progress':
          cmp = (statsA?.progressPercent || 0) - (statsB?.progressPercent || 0)
          break
        case 'confidence':
          cmp = (statsA?.averageConfidence || -1) - (statsB?.averageConfidence || -1)
          break
        default:
          cmp = 0
      }
      return cmp * dir
    })
    return list
  }, [jobs, jobStats, statusFilter, typeFilter, enabledFilter, search, sortKey, sortDir])

  function toggleExpanded(jobId: string) {
    setExpandedIds((prev) => ({ ...prev, [jobId]: !prev[jobId] }))
  }

  function toggleSort(key: SortKey) {
    if (sortKey === key) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'))
      return
    }
    setSortKey(key)
    setSortDir(key === 'name' ? 'asc' : 'desc')
  }

  async function handleUpload(files: File[]) {
    if (!uploadJob) return
    setUploading(true)
    setError(null)
    setNotice(`Uploading ${files.length} file${files.length === 1 ? '' : 's'}…`)
    try {
      await uploadBatchFiles(uploadJob.id, files)
      setNotice(
        `${files.length} file${files.length === 1 ? '' : 's'} uploaded to “${uploadJob.name}”.`,
      )
      setUploadJob(null)
      setLoading(true)
      await loadDashboard()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed.')
      setNotice(null)
    } finally {
      setUploading(false)
    }
  }

  async function handleDeleteJob(job: BatchJob) {
    if (
      !window.confirm(
        `Delete batch job “${job.name}”? This also removes its uploads and run history.`,
      )
    ) {
      return
    }
    setDeleting(true)
    try {
      await deleteBatchJob(job.id)
      setNotice(`Deleted “${job.name}”.`)
      setDrawerJob(null)
      setLoading(true)
      await loadDashboard()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete job.')
    } finally {
      setDeleting(false)
    }
  }

  const sortMark = (key: SortKey) =>
    sortKey === key ? (sortDir === 'asc' ? ' ↑' : ' ↓') : ''

  return (
    <div className="batch-page">
      <div className="batch-toolbar">
        <p className="batch-toolbar-note">
          Upload documents into an existing Batch Job and review processing results.
        </p>
        <button
          type="button"
          className="udi-btn udi-btn-ghost"
          onClick={() => {
            setLoading(true)
            void loadDashboard()
          }}
          disabled={loading}
        >
          Refresh
        </button>
      </div>

      {notice ? <p className="batch-notice info">{notice}</p> : null}
      {error ? <p className="batch-notice error">{error}</p> : null}

      <section className="an-cards batch-cards batch-dash-cards" aria-label="Batch dashboard summary">
        <article className="an-card">
          <p className="an-card-label">Total Batch Jobs</p>
          <p className="an-card-value">{loading ? '…' : dashboard.totalJobs}</p>
        </article>
        <article className="an-card">
          <p className="an-card-label">Active Jobs</p>
          <p className="an-card-value">{loading ? '…' : dashboard.activeJobs}</p>
        </article>
        <article className="an-card">
          <p className="an-card-label">Disabled Jobs</p>
          <p className="an-card-value">{loading ? '…' : dashboard.disabledJobs}</p>
        </article>
        <article className="an-card">
          <p className="an-card-label">Total Uploaded</p>
          <p className="an-card-value">{loading ? '…' : dashboard.totalUploaded}</p>
        </article>
        <article className="an-card">
          <p className="an-card-label">Documents Processed</p>
          <p className="an-card-value">{loading ? '…' : dashboard.documentsProcessed}</p>
        </article>
        <article className="an-card">
          <p className="an-card-label">Documents Failed</p>
          <p className="an-card-value">{loading ? '…' : dashboard.documentsFailed}</p>
        </article>
        <article className="an-card">
          <p className="an-card-label">Average Confidence</p>
          <p className="an-card-value an-card-value-sm">
            {loading
              ? '…'
              : dashboard.averageConfidence !== null
                ? `${dashboard.averageConfidence}%`
                : '—'}
          </p>
        </article>
        <article className="an-card">
          <p className="an-card-label">Last Processing Time</p>
          <p className="an-card-value an-card-value-sm">
            {loading ? '…' : formatRelativeTime(dashboard.lastProcessingTime)}
          </p>
          {!loading && dashboard.lastProcessingTime ? (
            <p className="an-card-note">{formatBatchTimestamp(dashboard.lastProcessingTime)}</p>
          ) : null}
        </article>
      </section>

      <section className="an-panel batch-table-panel">
        <div className="batch-panel-head">
          <div>
            <h3>Recent Batch Activity</h3>
            <p>Latest upload and processing events across jobs</p>
          </div>
        </div>
        {loading ? (
          <div className="udi-skeleton-list" aria-hidden>
            <div className="udi-skeleton-row" />
            <div className="udi-skeleton-row" />
          </div>
        ) : activity.length === 0 ? (
          <div className="batch-extract-empty">
            <p>No recent activity yet.</p>
            <button
              type="button"
              className="udi-btn udi-btn-primary"
              onClick={() => navigate('/batch-processing/config')}
            >
              Create a Batch Job
            </button>
          </div>
        ) : (
          <ul className="batch-activity-list">
            {activity.map((event) => (
              <li key={event.id}>
                <div>
                  <strong>{event.jobName}</strong>
                  <p>{event.message}</p>
                </div>
                <span>{formatRelativeTime(event.timestamp)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="an-panel batch-table-panel">
        <div className="batch-panel-head">
          <div>
            <h3>Batch Jobs</h3>
            <p>
              {loading
                ? 'Loading…'
                : `${filteredJobs.length} of ${jobs.length} job${jobs.length === 1 ? '' : 's'}`}
            </p>
          </div>
        </div>

        <div className="batch-filters">
          <label className="batch-field">
            <span>Search</span>
            <input
              type="search"
              placeholder="Search by job name"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </label>
          <label className="batch-field">
            <span>Status</span>
            <select
              value={statusFilter}
              onChange={(event) =>
                setStatusFilter(event.target.value as 'all' | BatchJobPipelineStatus)
              }
            >
              <option value="all">All statuses</option>
              <option value="Empty">Empty</option>
              <option value="Queued">Queued</option>
              <option value="Processing">Processing</option>
              <option value="Completed">Completed</option>
              <option value="Partially Failed">Partially Failed</option>
              <option value="Failed">Failed</option>
            </select>
          </label>
          <label className="batch-field">
            <span>Document Type</span>
            <select value={typeFilter} onChange={(event) => setTypeFilter(event.target.value)}>
              <option value="all">All types</option>
              {BATCH_DOCUMENT_TYPES.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </select>
          </label>
          <label className="batch-field">
            <span>Enabled</span>
            <select
              value={enabledFilter}
              onChange={(event) =>
                setEnabledFilter(event.target.value as 'all' | 'enabled' | 'disabled')
              }
            >
              <option value="all">All</option>
              <option value="enabled">Enabled</option>
              <option value="disabled">Disabled</option>
            </select>
          </label>
          <label className="batch-field">
            <span>Sort By</span>
            <select
              value={`${sortKey}:${sortDir}`}
              onChange={(event) => {
                const [key, dir] = event.target.value.split(':') as [SortKey, SortDir]
                setSortKey(key)
                setSortDir(dir)
              }}
            >
              <option value="name:asc">Job Name (A–Z)</option>
              <option value="name:desc">Job Name (Z–A)</option>
              <option value="created_at:desc">Created Date (Newest)</option>
              <option value="created_at:asc">Created Date (Oldest)</option>
              <option value="updated_at:desc">Last Updated (Newest)</option>
              <option value="updated_at:asc">Last Updated (Oldest)</option>
              <option value="uploaded:desc">Uploaded Documents (High)</option>
              <option value="uploaded:asc">Uploaded Documents (Low)</option>
              <option value="progress:desc">Processing Progress (High)</option>
              <option value="progress:asc">Processing Progress (Low)</option>
              <option value="confidence:desc">Average Confidence (High)</option>
              <option value="confidence:asc">Average Confidence (Low)</option>
            </select>
          </label>
        </div>

        <div className="batch-table-scroll">
          <table className="an-table batch-jobs-table">
            <thead>
              <tr>
                <th aria-label="Expand" />
                <th>
                  <button type="button" className="batch-sort-btn" onClick={() => toggleSort('name')}>
                    Job Name{sortMark('name')}
                  </button>
                </th>
                <th>Document Type</th>
                <th>Schedule</th>
                <th>
                  <button
                    type="button"
                    className="batch-sort-btn"
                    onClick={() => toggleSort('uploaded')}
                  >
                    Uploaded Documents{sortMark('uploaded')}
                  </button>
                </th>
                <th>
                  <button
                    type="button"
                    className="batch-sort-btn"
                    onClick={() => toggleSort('progress')}
                  >
                    Processing Progress{sortMark('progress')}
                  </button>
                </th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={8} className="an-table-empty">
                    Loading batch jobs…
                  </td>
                </tr>
              ) : null}

              {!loading && jobs.length === 0 ? (
                <tr>
                  <td colSpan={8} className="an-table-empty">
                    <div className="batch-table-empty-cta">
                      <p>No batch jobs yet.</p>
                      <button
                        type="button"
                        className="udi-btn udi-btn-primary"
                        onClick={() => navigate('/batch-processing/config')}
                      >
                        Create a Batch Job
                      </button>
                    </div>
                  </td>
                </tr>
              ) : null}

              {!loading && jobs.length > 0 && filteredJobs.length === 0 ? (
                <tr>
                  <td colSpan={8} className="an-table-empty">
                    No jobs match the current filters.
                  </td>
                </tr>
              ) : null}

              {filteredJobs.map((job) => {
                const stats = jobStats[job.id]
                const expanded = Boolean(expandedIds[job.id])
                return (
                  <Fragment key={job.id}>
                    <tr
                      className="batch-job-row"
                      onClick={() => setDrawerJob(job)}
                    >
                      <td onClick={(event) => event.stopPropagation()}>
                        <button
                          type="button"
                          className={`batch-expand-btn${expanded ? ' open' : ''}`}
                          aria-expanded={expanded}
                          aria-label={expanded ? 'Collapse statistics' : 'Expand statistics'}
                          onClick={() => toggleExpanded(job.id)}
                        >
                          ▾
                        </button>
                      </td>
                      <td>{job.name}</td>
                      <td>{job.document_type}</td>
                      <td>{scheduleLabel(job)}</td>
                      <td>
                        {stats.total} {stats.total === 1 ? 'File' : 'Files'}
                      </td>
                      <td>
                        <ProgressCell stats={stats} />
                      </td>
                      <td>
                        <span className={`batch-status ${pipelineStatusClass(stats.pipelineStatus)}`}>
                          {stats.pipelineStatus}
                        </span>
                      </td>
                      <td onClick={(event) => event.stopPropagation()}>
                        <div className="batch-row-actions">
                          <button
                            type="button"
                            className="udi-btn udi-btn-primary"
                            onClick={() => {
                              setError(null)
                              setUploadJob(job)
                            }}
                          >
                            Upload
                          </button>
                          <button
                            type="button"
                            className="udi-btn udi-btn-ghost"
                            onClick={() =>
                              navigate(`/batch-processing/upload/results/${job.id}`)
                            }
                          >
                            Results
                          </button>
                        </div>
                      </td>
                    </tr>
                    {expanded ? (
                      <tr className="batch-job-stats-row">
                        <td colSpan={8}>
                          <div className="batch-job-stats-grid">
                            <div>
                              <span>Total Uploaded</span>
                              <strong>{stats.total}</strong>
                            </div>
                            <div>
                              <span>Processed</span>
                              <strong>{stats.processed}</strong>
                            </div>
                            <div>
                              <span>Failed</span>
                              <strong>{stats.failed}</strong>
                            </div>
                            <div>
                              <span>Queued</span>
                              <strong>{stats.queued + stats.processing}</strong>
                            </div>
                            <div>
                              <span>Average Confidence</span>
                              <strong>
                                {stats.averageConfidence !== null
                                  ? `${stats.averageConfidence}%`
                                  : '—'}
                              </strong>
                            </div>
                            <div>
                              <span>Average Processing Time</span>
                              <strong>
                                {formatDurationSeconds(stats.averageProcessingSeconds)}
                              </strong>
                            </div>
                            <div>
                              <span>Last Upload Time</span>
                              <strong>{formatRelativeTime(stats.lastUploadTime)}</strong>
                            </div>
                            <div>
                              <span>Last Processed Time</span>
                              <strong>{formatRelativeTime(stats.lastProcessedTime)}</strong>
                            </div>
                            <div className="wide">
                              <span>Latest Uploaded File</span>
                              <strong>{stats.latestUploadedFile || '—'}</strong>
                            </div>
                          </div>
                        </td>
                      </tr>
                    ) : null}
                  </Fragment>
                )
              })}
            </tbody>
          </table>
        </div>
      </section>

      {uploadJob ? (
        <BatchUploadModal
          job={uploadJob}
          uploading={uploading}
          onClose={() => {
            if (!uploading) setUploadJob(null)
          }}
          onUpload={handleUpload}
        />
      ) : null}

      {drawerJob && jobStats[drawerJob.id] ? (
        <BatchJobDetailsDrawer
          job={drawerJob}
          stats={jobStats[drawerJob.id]}
          uploads={uploads}
          runs={runs}
          deleting={deleting}
          onClose={() => setDrawerJob(null)}
          onUpload={() => {
            setUploadJob(drawerJob)
            setDrawerJob(null)
          }}
          onOpenResults={() => {
            navigate(`/batch-processing/upload/results/${drawerJob.id}`)
          }}
          onEdit={() => {
            navigate(`/batch-processing/config?edit=${encodeURIComponent(drawerJob.id)}`)
          }}
          onDelete={() => void handleDeleteJob(drawerJob)}
        />
      ) : null}
    </div>
  )
}
