import { useCallback, useEffect, useId, useMemo, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import { decideApproval, listMyApprovals, type ApprovalItem } from '../api/approvals'

function formatDate(value?: string | null): string {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })
}

function statusBadge(item: ApprovalItem): { label: string; className: string } {
  if (item.status === 'approved') return { label: 'Approved', className: 'dms-ai-pill saved' }
  if (item.status === 'rejected') return { label: 'Rejected', className: 'dms-ai-pill failed' }
  if (item.can_act) return { label: 'Pending', className: 'dms-ai-pill pending' }
  return { label: `Level ${item.current_level}`, className: 'dms-ai-pill processing' }
}

type LocationState = { folderName?: string; projectName?: string } | null

export default function FolderApprovalFilesPage() {
  const { folderId = '' } = useParams()
  const navigate = useNavigate()
  const location = useLocation()
  const state = (location.state as LocationState) || null
  const searchId = useId()

  const [items, setItems] = useState<ApprovalItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const [busyId, setBusyId] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const all = await listMyApprovals()
      setItems(
        all.filter(
          (item) => item.approval_type === 'folder_upload' && item.folder_id === folderId,
        ),
      )
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load files.')
    } finally {
      setLoading(false)
    }
  }, [folderId])

  useEffect(() => {
    void refresh()
  }, [refresh])

  const folderName = items[0]?.folder_name || state?.folderName || 'Folder'
  const projectName = items[0]?.project_name || state?.projectName || ''

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return items
    return items.filter(
      (item) =>
        item.file_name.toLowerCase().includes(q) ||
        item.submitted_by_name.toLowerCase().includes(q),
    )
  }, [items, query])

  async function onDecision(item: ApprovalItem, decision: 'approve' | 'reject') {
    if (busyId || !item.can_act) return
    setBusyId(item.id)
    setError('')
    try {
      const updated = await decideApproval(item.id, decision)
      setItems((prev) => prev.map((row) => (row.id === updated.id ? updated : row)))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit decision.')
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div className="members-page">
      <div className="company-toolbar">
        <div className="cmp-filter-group">
          <button
            type="button"
            className="dms-ai-back-btn"
            onClick={() => navigate('/workspace/my-approvals')}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
              <path d="M15 18l-6-6 6-6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            Back to My Approval
          </button>
          <div className="cmp-search">
            <label htmlFor={searchId} className="cmp-visually-hidden">
              Search files
            </label>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
              <circle cx="11" cy="11" r="6.5" />
              <path d="m16 16 4 4" strokeLinecap="round" />
            </svg>
            <input
              id={searchId}
              type="search"
              className="cmp-input"
              placeholder="Search files"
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
            aria-label="Refresh files"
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
            <h2>{folderName}</h2>
            {projectName ? <span className="cmp-user-sub">{projectName}</span> : null}
            {!loading ? (
              <span className="cmp-count">
                {filtered.length} {filtered.length === 1 ? 'file' : 'files'}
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
            <p className="cmp-state-title">No files found</p>
            <p className="cmp-state-text">
              {query.trim()
                ? 'Try a different search term.'
                : 'No files are awaiting approval in this folder.'}
            </p>
          </div>
        ) : (
          <div className="cmp-table-wrap">
            <table className="cmp-table">
              <thead>
                <tr>
                  <th scope="col">File Name</th>
                  <th scope="col">Date</th>
                  <th scope="col">Uploaded By</th>
                  <th scope="col">Status</th>
                  <th scope="col" className="cmp-action-col">
                    Action
                  </th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((item) => {
                  const badge = statusBadge(item)
                  const isBusy = busyId === item.id
                  return (
                    <tr key={item.id}>
                      <td>
                        <span className="cmp-user-primary">{item.file_name}</span>
                      </td>
                      <td>{formatDate(item.submitted_at)}</td>
                      <td>{item.submitted_by_name || '—'}</td>
                      <td>
                        <span className={badge.className}>{badge.label}</span>
                      </td>
                      <td className="cmp-action-cell">
                        <div className="cmp-row-actions">
                          <button
                            type="button"
                            className="cmp-row-icon-btn users"
                            title="View"
                            aria-label={`View ${item.file_name}`}
                            onClick={() =>
                              navigate(`/workspace/my-approvals/${item.id}`, { state: { item } })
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
                          {item.can_act ? (
                            <>
                              <button
                                type="button"
                                className="cmp-row-icon-btn approve"
                                title="Approve"
                                aria-label={`Approve ${item.file_name}`}
                                disabled={isBusy}
                                onClick={() => void onDecision(item, 'approve')}
                              >
                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden>
                                  <path d="M5 13l4 4L19 7" strokeLinecap="round" strokeLinejoin="round" />
                                </svg>
                              </button>
                              <button
                                type="button"
                                className="cmp-row-icon-btn delete"
                                title="Reject"
                                aria-label={`Reject ${item.file_name}`}
                                disabled={isBusy}
                                onClick={() => void onDecision(item, 'reject')}
                              >
                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden>
                                  <path d="M6 6l12 12M18 6 6 18" strokeLinecap="round" />
                                </svg>
                              </button>
                            </>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}
