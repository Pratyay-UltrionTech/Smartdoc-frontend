import { useCallback, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  BATCH_DOCUMENT_TYPES,
  BATCH_FREQUENCIES,
  createBatchJob,
  deleteBatchJob,
  fetchBatchJobs,
  fetchBatchRuns,
  fetchBatchSummary,
  formatBatchTimestamp,
  batchFrequencyLabel,
  runBatchJobNow,
  updateBatchJob,
  type BatchJob,
  type BatchJobInput,
  type BatchRun,
  type BatchSummary,
} from '../../api/batch'

type TabKey = 'jobs' | 'history'

const EMPTY_SUMMARY: BatchSummary = {
  configured_jobs: 0,
  successful_runs: 0,
  failed_runs: 0,
  documents_processed: 0,
}

const EMPTY_FORM: BatchJobInput = {
  name: '',
  document_type: 'Insurance',
  frequency: 'daily',
  time: '19:00',
  enabled: true,
}

export default function BatchProcessingPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const [tab, setTab] = useState<TabKey>('jobs')
  const [summary, setSummary] = useState<BatchSummary>(EMPTY_SUMMARY)
  const [jobs, setJobs] = useState<BatchJob[]>([])
  const [runs, setRuns] = useState<BatchRun[]>([])
  const [form, setForm] = useState<BatchJobInput>(EMPTY_FORM)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [busyJobId, setBusyJobId] = useState<string | null>(null)
  const [notice, setNotice] = useState<{ tone: 'success' | 'error' | 'info'; message: string } | null>(
    null,
  )

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [summaryResult, jobsResult, runsResult] = await Promise.all([
        fetchBatchSummary(),
        fetchBatchJobs(),
        fetchBatchRuns(100),
      ])
      setSummary(summaryResult)
      setJobs(jobsResult)
      setRuns(runsResult)
      return jobsResult
    } catch (error) {
      setNotice({
        tone: 'error',
        message: error instanceof Error ? error.message : 'Failed to load batch data.',
      })
      return [] as BatchJob[]
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  useEffect(() => {
    const editId = searchParams.get('edit')
    if (!editId || loading || jobs.length === 0) return
    const job = jobs.find((item) => item.id === editId)
    if (!job) return
    setEditingId(job.id)
    setForm({
      name: job.name,
      document_type: job.document_type,
      frequency: job.frequency,
      time: job.time,
      enabled: job.enabled,
    })
    setTab('jobs')
    setNotice({ tone: 'info', message: `Editing “${job.name}”.` })
    const next = new URLSearchParams(searchParams)
    next.delete('edit')
    setSearchParams(next, { replace: true })
  }, [searchParams, setSearchParams, loading, jobs])

  function resetForm() {
    setForm(EMPTY_FORM)
    setEditingId(null)
  }

  function startEdit(job: BatchJob) {
    setEditingId(job.id)
    setForm({
      name: job.name,
      document_type: job.document_type,
      frequency: job.frequency,
      time: job.time,
      enabled: job.enabled,
    })
    setTab('jobs')
    setNotice(null)
  }

  async function handleSubmit() {
    if (saving) return
    if (!form.name.trim()) {
      setNotice({ tone: 'error', message: 'Job name is required.' })
      return
    }
    setSaving(true)
    setNotice({ tone: 'info', message: editingId ? 'Updating job…' : 'Creating job…' })
    try {
      if (editingId) {
        await updateBatchJob(editingId, form)
        setNotice({ tone: 'success', message: 'Batch job updated.' })
      } else {
        await createBatchJob(form)
        setNotice({ tone: 'success', message: 'Batch job created.' })
      }
      resetForm()
      await load()
    } catch (error) {
      setNotice({
        tone: 'error',
        message: error instanceof Error ? error.message : 'Failed to save batch job.',
      })
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete(job: BatchJob) {
    if (!window.confirm(`Delete job "${job.name}"?`)) return
    setBusyJobId(job.id)
    try {
      await deleteBatchJob(job.id)
      if (editingId === job.id) resetForm()
      setNotice({ tone: 'success', message: 'Batch job deleted.' })
      await load()
    } catch (error) {
      setNotice({
        tone: 'error',
        message: error instanceof Error ? error.message : 'Failed to delete job.',
      })
    } finally {
      setBusyJobId(null)
    }
  }

  async function handleRunNow(job: BatchJob) {
    setBusyJobId(job.id)
    setNotice({ tone: 'info', message: `Running "${job.name}"…` })
    try {
      const run = await runBatchJobNow(job.id)
      setNotice({
        tone: run.status === 'SUCCESS' ? 'success' : 'error',
        message: `${job.name}: ${run.status} · ${run.documents_processed} docs · ${run.duration_seconds}s`,
      })
      setTab('history')
      await load()
    } catch (error) {
      setNotice({
        tone: 'error',
        message: error instanceof Error ? error.message : 'Run now failed.',
      })
    } finally {
      setBusyJobId(null)
    }
  }

  return (
    <div className="batch-page">
      <div className="batch-toolbar">
        <p className="batch-toolbar-note">
          Schedule simulated enterprise document batches for demo visibility.
        </p>
        <button type="button" className="udi-btn udi-btn-ghost" onClick={() => void load()} disabled={loading}>
          Refresh
        </button>
      </div>

      <section className="an-cards batch-cards" aria-label="Batch summary">
        <article className="an-card">
          <p className="an-card-label">Configured Jobs</p>
          <p className="an-card-value">{summary.configured_jobs}</p>
        </article>
        <article className="an-card">
          <p className="an-card-label">Successful Runs</p>
          <p className="an-card-value">{summary.successful_runs}</p>
        </article>
        <article className="an-card">
          <p className="an-card-label">Failed Runs</p>
          <p className="an-card-value">{summary.failed_runs}</p>
        </article>
        <article className="an-card">
          <p className="an-card-label">Documents Processed</p>
          <p className="an-card-value">{summary.documents_processed}</p>
        </article>
      </section>

      {notice ? (
        <p className={`batch-notice ${notice.tone}`} role="status">
          {notice.message}
        </p>
      ) : null}

      <div className="uan-tabs batch-tabs" role="tablist" aria-label="Batch processing tabs">
        <button
          type="button"
          role="tab"
          className={`uan-tab${tab === 'jobs' ? ' active' : ''}`}
          aria-selected={tab === 'jobs'}
          onClick={() => setTab('jobs')}
        >
          Batch Job Configuration
        </button>
        <button
          type="button"
          role="tab"
          className={`uan-tab${tab === 'history' ? ' active' : ''}`}
          aria-selected={tab === 'history'}
          onClick={() => setTab('history')}
        >
          Execution History
        </button>
      </div>

      {tab === 'jobs' ? (
        <div className="batch-tab-stack">
          <section className="an-panel batch-form-panel">
            <div className="batch-form-head">
              <div>
                <h3>{editingId ? 'Edit batch job' : 'Create batch job'}</h3>
                <p>Jobs are simulated for demo — no Document Intelligence pipeline is invoked.</p>
              </div>
              {editingId ? (
                <button type="button" className="udi-btn udi-btn-ghost" onClick={resetForm}>
                  Cancel edit
                </button>
              ) : null}
            </div>

            <div className="batch-form-grid">
              <label className="batch-field">
                <span>Job Name</span>
                <input
                  type="text"
                  value={form.name}
                  placeholder="Daily Insurance Processing"
                  onChange={(event) => setForm((prev) => ({ ...prev, name: event.target.value }))}
                />
              </label>

              <label className="batch-field">
                <span>Document Type</span>
                <select
                  value={form.document_type}
                  onChange={(event) =>
                    setForm((prev) => ({ ...prev, document_type: event.target.value }))
                  }
                >
                  {BATCH_DOCUMENT_TYPES.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
              </label>

              <label className="batch-field">
                <span>Frequency</span>
                <select
                  value={form.frequency}
                  onChange={(event) => setForm((prev) => ({ ...prev, frequency: event.target.value }))}
                >
                  {BATCH_FREQUENCIES.map((item) => (
                    <option key={item.value} value={item.value}>
                      {item.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="batch-field">
                <span>Execution Time (IST)</span>
                <input
                  type="time"
                  value={form.time}
                  onChange={(event) => setForm((prev) => ({ ...prev, time: event.target.value }))}
                />
              </label>

              <label className="batch-enabled">
                <input
                  type="checkbox"
                  checked={form.enabled}
                  onChange={(event) => setForm((prev) => ({ ...prev, enabled: event.target.checked }))}
                />
                <span>Enabled</span>
              </label>
            </div>

            <div className="batch-form-actions">
              <button
                type="button"
                className="udi-btn udi-btn-primary"
                disabled={saving}
                onClick={() => void handleSubmit()}
              >
                {saving ? 'Saving…' : editingId ? 'Update Job' : 'Create Job'}
              </button>
            </div>
          </section>

          <section className="an-panel batch-table-panel">
            <div className="batch-panel-head">
              <h3>Configured Jobs</h3>
              <p>{loading ? 'Loading…' : `${jobs.length} job${jobs.length === 1 ? '' : 's'}`}</p>
            </div>
            <div className="batch-table-scroll">
              <table className="an-table">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Type</th>
                    <th>Frequency</th>
                    <th>Time</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {!loading && jobs.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="an-table-empty">
                        No batch jobs configured yet.
                      </td>
                    </tr>
                  ) : null}
                  {jobs.map((job) => (
                    <tr key={job.id}>
                      <td>{job.name}</td>
                      <td>{job.document_type}</td>
                      <td>{batchFrequencyLabel(job.frequency)}</td>
                      <td>{job.time} IST</td>
                      <td>
                        <span className={`batch-status ${job.enabled ? 'on' : 'off'}`}>
                          {job.enabled ? 'Enabled' : 'Disabled'}
                        </span>
                      </td>
                      <td>
                        <div className="batch-row-actions">
                          <button
                            type="button"
                            className="udi-btn udi-btn-ghost"
                            disabled={busyJobId === job.id}
                            onClick={() => startEdit(job)}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            className="udi-btn udi-btn-ghost"
                            disabled={busyJobId === job.id}
                            onClick={() => void handleRunNow(job)}
                          >
                            Run Now
                          </button>
                          <button
                            type="button"
                            className="udi-btn udi-btn-ghost"
                            disabled={busyJobId === job.id}
                            onClick={() => void handleDelete(job)}
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      ) : null}

      {tab === 'history' ? (
        <section className="an-panel batch-table-panel">
          <div className="batch-panel-head">
            <h3>Execution History</h3>
            <p>{loading ? 'Loading…' : `${runs.length} run${runs.length === 1 ? '' : 's'}`}</p>
          </div>
          <div className="batch-table-scroll">
            <table className="an-table">
              <thead>
                <tr>
                  <th>Run Time</th>
                  <th>Job Name</th>
                  <th>Status</th>
                  <th>Documents Processed</th>
                  <th>Duration</th>
                  <th>Triggered By</th>
                </tr>
              </thead>
              <tbody>
                {!loading && runs.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="an-table-empty">
                      No execution history yet. Use Run Now or wait for a schedule.
                    </td>
                  </tr>
                ) : null}
                {runs.map((run) => (
                  <tr key={run.id}>
                    <td>{formatBatchTimestamp(run.run_time)}</td>
                    <td>{run.job_name}</td>
                    <td>
                      <span className={`batch-status ${run.status === 'SUCCESS' ? 'ok' : 'fail'}`}>
                        {run.status}
                      </span>
                    </td>
                    <td>{run.documents_processed}</td>
                    <td>{run.duration_seconds}s</td>
                    <td>{run.triggered_by === 'manual' ? 'Manual' : 'Scheduler'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}
    </div>
  )
}
