import {
  formatBatchTimestamp,
  batchFrequencyLabel,
  type BatchJob,
  type BatchRun,
  type BatchUploadItem,
} from '../../api/batch'
import {
  formatDurationSeconds,
  formatRelativeTime,
  pipelineStatusClass,
  type BatchJobStats,
} from './batchAnalytics'

type BatchJobDetailsDrawerProps = {
  job: BatchJob
  stats: BatchJobStats
  uploads: BatchUploadItem[]
  runs: BatchRun[]
  onClose: () => void
  onUpload: () => void
  onOpenResults: () => void
  onEdit: () => void
  onDelete: () => void
  deleting?: boolean
}

export default function BatchJobDetailsDrawer({
  job,
  stats,
  uploads,
  runs,
  onClose,
  onUpload,
  onOpenResults,
  onEdit,
  onDelete,
  deleting = false,
}: BatchJobDetailsDrawerProps) {
  const jobRuns = runs
    .filter((run) => run.job_id === job.id)
    .sort((a, b) => Date.parse(b.run_time) - Date.parse(a.run_time))
  const lastSuccess = jobRuns.find((run) => run.status === 'SUCCESS') || null
  const lastFailed = jobRuns.find((run) => run.status !== 'SUCCESS') || null
  const recentUploads = [...uploads]
    .filter((item) => item.job_id === job.id)
    .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))
    .slice(0, 5)

  return (
    <div className="batch-drawer-backdrop" role="presentation" onClick={onClose}>
      <aside
        className="batch-drawer"
        role="dialog"
        aria-modal="true"
        aria-labelledby="batch-drawer-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="batch-drawer-head">
          <div>
            <h3 id="batch-drawer-title">{job.name}</h3>
            <p>{job.document_type}</p>
          </div>
          <button type="button" className="udi-btn udi-btn-ghost" onClick={onClose}>
            Close
          </button>
        </div>

        <div className="batch-drawer-body">
          <section>
            <h4>Job Information</h4>
            <dl className="batch-summary-list">
              <div>
                <dt>Status</dt>
                <dd>
                  <span className={`batch-status ${pipelineStatusClass(stats.pipelineStatus)}`}>
                    {stats.pipelineStatus}
                  </span>
                </dd>
              </div>
              <div>
                <dt>Schedule</dt>
                <dd>
                  {batchFrequencyLabel(job.frequency)} · {job.time} IST
                </dd>
              </div>
              <div>
                <dt>Enabled</dt>
                <dd>{job.enabled ? 'Yes' : 'No'}</dd>
              </div>
              <div>
                <dt>Created</dt>
                <dd>{formatBatchTimestamp(job.created_at)}</dd>
              </div>
              <div>
                <dt>Last Updated</dt>
                <dd>{formatBatchTimestamp(job.updated_at)}</dd>
              </div>
              <div>
                <dt>Created By</dt>
                <dd>{job.created_by || '—'}</dd>
              </div>
            </dl>
          </section>

          <section>
            <h4>Statistics</h4>
            <dl className="batch-summary-list">
              <div>
                <dt>Total Uploaded</dt>
                <dd>{stats.total}</dd>
              </div>
              <div>
                <dt>Processed</dt>
                <dd>{stats.processed}</dd>
              </div>
              <div>
                <dt>Failed</dt>
                <dd>{stats.failed}</dd>
              </div>
              <div>
                <dt>Queued</dt>
                <dd>{stats.queued + stats.processing}</dd>
              </div>
              <div>
                <dt>Average Confidence</dt>
                <dd>{stats.averageConfidence !== null ? `${stats.averageConfidence}%` : '—'}</dd>
              </div>
              <div>
                <dt>Avg Processing Time</dt>
                <dd>{formatDurationSeconds(stats.averageProcessingSeconds)}</dd>
              </div>
              <div>
                <dt>Progress</dt>
                <dd>{stats.total === 0 ? 'No documents uploaded' : `${stats.progressPercent}%`}</dd>
              </div>
            </dl>
          </section>

          <section>
            <h4>Execution History</h4>
            {jobRuns.length === 0 ? (
              <p className="batch-drawer-empty">No processing history for this job yet.</p>
            ) : (
              <ul className="batch-drawer-list">
                {jobRuns.slice(0, 5).map((run) => (
                  <li key={run.id}>
                    <strong>{run.status}</strong>
                    <span>
                      {formatBatchTimestamp(run.run_time)} · {run.documents_processed} docs ·{' '}
                      {run.triggered_by === 'manual' ? 'Manual' : 'Scheduler'}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            <dl className="batch-summary-list" style={{ marginTop: '0.75rem' }}>
              <div>
                <dt>Last Successful Run</dt>
                <dd>
                  {lastSuccess
                    ? `${formatBatchTimestamp(lastSuccess.run_time)} · ${lastSuccess.documents_processed} docs`
                    : '—'}
                </dd>
              </div>
              <div>
                <dt>Last Failed Run</dt>
                <dd>
                  {lastFailed ? formatBatchTimestamp(lastFailed.run_time) : '—'}
                </dd>
              </div>
            </dl>
          </section>

          <section>
            <h4>Recent Uploads</h4>
            {recentUploads.length === 0 ? (
              <p className="batch-drawer-empty">No uploads for this job yet.</p>
            ) : (
              <ul className="batch-drawer-list">
                {recentUploads.map((item) => (
                  <li key={item.id}>
                    <strong>{item.filename}</strong>
                    <span>
                      {item.status} · {formatRelativeTime(item.created_at)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section>
            <h4>Quick Actions</h4>
            <div className="batch-drawer-actions">
              <button type="button" className="udi-btn udi-btn-primary" onClick={onUpload}>
                Upload Documents
              </button>
              <button type="button" className="udi-btn udi-btn-secondary" onClick={onOpenResults}>
                Open Results
              </button>
              <button type="button" className="udi-btn udi-btn-ghost" onClick={onEdit}>
                Edit Job
              </button>
              <button
                type="button"
                className="udi-btn udi-btn-ghost"
                disabled={deleting}
                onClick={onDelete}
              >
                {deleting ? 'Deleting…' : 'Delete Job'}
              </button>
            </div>
          </section>
        </div>
      </aside>
    </div>
  )
}
