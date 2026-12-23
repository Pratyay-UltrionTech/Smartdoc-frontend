import { useCallback, useEffect, useId, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import { deleteWorkflow, listWorkflows, type Workflow } from '../api/workflows'
import { useAuth } from '../auth/AuthContext'
import { useConfirm } from '../components/ConfirmDialog'

function formatDate(value?: string | null): string {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })
}

export default function WorkflowPage() {
  const { workflowAccess } = useAuth()
  const canWrite = workflowAccess.write
  const confirm = useConfirm()
  const navigate = useNavigate()
  const searchId = useId()

  const [workflows, setWorkflows] = useState<Workflow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const [viewWorkflow, setViewWorkflow] = useState<Workflow | null>(null)

  const refresh = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      setWorkflows(await listWorkflows())
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load workflows.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void refresh()
  }, [refresh])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return workflows
    return workflows.filter(
      (wf) =>
        wf.name.toLowerCase().includes(q) ||
        wf.created_by_name.toLowerCase().includes(q) ||
        wf.project_name.toLowerCase().includes(q) ||
        wf.folder_name.toLowerCase().includes(q),
    )
  }, [workflows, query])

  async function onDelete(wf: Workflow) {
    const ok = await confirm({
      title: 'Delete workflow?',
      message: (
        <>
          <strong>{wf.name}</strong> will be permanently deleted.
        </>
      ),
      confirmLabel: 'Delete Workflow',
    })
    if (!ok) return
    setError('')
    try {
      await deleteWorkflow(wf.id)
      setWorkflows((prev) => prev.filter((item) => item.id !== wf.id))
      if (viewWorkflow?.id === wf.id) setViewWorkflow(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete workflow.')
    }
  }

  return (
    <div className="members-page">
      <div className="company-toolbar">
        <div className="cmp-filter-group">
          <div className="cmp-search">
            <label htmlFor={searchId} className="cmp-visually-hidden">
              Search workflows
            </label>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
              <circle cx="11" cy="11" r="6.5" />
              <path d="m16 16 4 4" strokeLinecap="round" />
            </svg>
            <input
              id={searchId}
              type="search"
              className="cmp-input"
              placeholder="Search workflows"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </div>
        </div>
        <div className="cmp-list-actions">
          <button
            type="button"
            className="cmp-refresh-btn"
            onClick={() => void refresh()}
            disabled={loading}
            aria-label="Refresh workflows"
            title="Refresh"
          >
            <svg
              className={loading ? 'cmp-spin-icon' : undefined}
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              aria-hidden
            >
              <path d="M20 12a8 8 0 1 1-2.34-5.66L20 8.5" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M20 4v4.5h-4.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
          {canWrite ? (
            <button
              type="button"
              className="udi-btn udi-btn-primary cmp-add-btn"
              onClick={() => navigate('/workspace/workflow/new')}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden>
                <path d="M12 5v14M5 12h14" strokeLinecap="round" />
              </svg>
              New Workflow
            </button>
          ) : null}
        </div>
      </div>

      {error ? (
        <div className="cmp-alert error" role="alert">
          {error}
        </div>
      ) : null}

      <section className="members-card cmp-card cmp-list-card">
        <div className="cmp-list-head">
          <div className="cmp-list-title">
            <h2>Workflows</h2>
            {!loading ? (
              <span className="cmp-count">
                {filtered.length} {filtered.length === 1 ? 'workflow' : 'workflows'}
              </span>
            ) : null}
          </div>
        </div>

        {loading ? (
          <div className="cmp-skeleton" aria-busy="true">
            {Array.from({ length: 3 }).map((_, idx) => (
              <div key={idx} className="cmp-skeleton-row">
                <span className="cmp-skeleton-block cmp-skeleton-line" />
                <span className="cmp-skeleton-block cmp-skeleton-pill" />
              </div>
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="cmp-state">
            <p className="cmp-state-title">
              {query.trim() ? 'No matching workflows' : 'No workflows yet'}
            </p>
            <p className="cmp-state-text">
              {query.trim()
                ? 'Try a different search term.'
                : canWrite
                  ? 'Click New Workflow to create your first approval workflow.'
                  : 'No workflows have been configured yet.'}
            </p>
          </div>
        ) : (
          <div className="cmp-table-wrap">
            <table className="cmp-table">
              <thead>
                <tr>
                  <th scope="col">Name</th>
                  <th scope="col">Levels</th>
                  <th scope="col">Created By</th>
                  <th scope="col">Date</th>
                  <th scope="col" className="cmp-action-col">
                    Action
                  </th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((wf) => (
                  <tr key={wf.id}>
                    <td data-label="Name">
                      <div className="cmp-user-cell">
                        <span className="cmp-user-primary">{wf.name}</span>
                        <span className="cmp-user-sub">
                          {wf.workflow_type === 'folder_upload' ? 'Folder Upload' : 'AI Extracted Data'}
                          {wf.project_name || wf.folder_name ? ' · ' : ''}
                          {wf.project_name}
                          {wf.project_name && wf.folder_name ? ' / ' : ''}
                          {wf.folder_name}
                        </span>
                      </div>
                    </td>
                    <td data-label="Levels">
                      <span className="cmp-role-badge">
                        {wf.level_count} {wf.level_count === 1 ? 'Level' : 'Levels'}
                      </span>
                    </td>
                    <td data-label="Created By">{wf.created_by_name || '—'}</td>
                    <td data-label="Date">{formatDate(wf.created_at)}</td>
                    <td className="cmp-action-cell">
                      <div className="cmp-row-actions">
                        <button
                          type="button"
                          className="cmp-row-icon-btn users"
                          title="View"
                          aria-label={`View ${wf.name}`}
                          onClick={() =>
                            navigate(`/workspace/workflow/${wf.id}`, { state: { workflow: wf } })
                          }
                        >
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden>
                            <path
                              d="M2.5 12s3.5-6.5 9.5-6.5 9.5 6.5 9.5 6.5-3.5 6.5-9.5 6.5S2.5 12 2.5 12Z"
                              strokeLinejoin="round"
                            />
                            <circle cx="12" cy="12" r="2.6" />
                          </svg>
                        </button>
                        {canWrite ? (
                          <button
                            type="button"
                            className="cmp-row-icon-btn delete"
                            title="Delete Workflow"
                            aria-label={`Delete ${wf.name}`}
                            onClick={() => void onDelete(wf)}
                          >
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden>
                              <path d="M4.5 6.5h15M9.5 6.5V4.8a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1v1.7" strokeLinecap="round" />
                              <path d="M6.5 6.5 7.4 19a1.5 1.5 0 0 0 1.5 1.4h6.2a1.5 1.5 0 0 0 1.5-1.4l.9-12.5" strokeLinejoin="round" />
                              <path d="M10 11v5.5M14 11v5.5" strokeLinecap="round" />
                            </svg>
                          </button>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* View Workflow Modal */}
      {viewWorkflow
        ? createPortal(
            <div
              className="cmp-modal-backdrop"
              role="dialog"
              aria-modal="true"
              aria-label={`Workflow ${viewWorkflow.name}`}
              onClick={(event) => {
                if (event.target === event.currentTarget) setViewWorkflow(null)
              }}
            >
              <div className="cmp-modal cmp-modal-wide">
                <section className="members-card cmp-card">
                  <div className="cmp-card-head cmp-card-head-row">
                    <div>
                      <h2>{viewWorkflow.name}</h2>
                      <p className="members-sub">
                        {viewWorkflow.project_name ? `${viewWorkflow.project_name}` : ''}
                        {viewWorkflow.project_name && viewWorkflow.folder_name ? ' / ' : ''}
                        {viewWorkflow.folder_name ? `${viewWorkflow.folder_name}` : ''}
                        {(viewWorkflow.project_name || viewWorkflow.folder_name) ? ' · ' : ''}
                        Created by {viewWorkflow.created_by_name || '—'} on{' '}
                        {formatDate(viewWorkflow.created_at)}
                      </p>
                    </div>
                    <button
                      type="button"
                      className="cmp-icon-btn"
                      onClick={() => setViewWorkflow(null)}
                      aria-label="Close"
                    >
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
                        <path d="M6 6l12 12M18 6 6 18" strokeLinecap="round" />
                      </svg>
                    </button>
                  </div>

                  <div className="cmp-table-wrap">
                    <table className="cmp-table">
                      <thead>
                        <tr>
                          <th scope="col">Level</th>
                          <th scope="col">Approver</th>
                        </tr>
                      </thead>
                      <tbody>
                        {viewWorkflow.levels.map((lvl) => (
                          <tr key={lvl.level}>
                            <td>Level {lvl.level}</td>
                            <td>{lvl.approver_name || lvl.approver || '—'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              </div>
            </div>,
            document.body,
          )
        : null}
    </div>
  )
}
