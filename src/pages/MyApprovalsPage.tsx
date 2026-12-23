import { useCallback, useEffect, useId, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { listMyApprovals, type ApprovalItem } from '../api/approvals'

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

type ApprovalTab = 'folder_upload' | 'ai_extraction'

type FolderGroup = {
  folder_id: string
  folder_name: string
  project_name: string
  pending_count: number
  total_count: number
}

export default function MyApprovalsPage() {
  const navigate = useNavigate()
  const searchId = useId()

  const [items, setItems] = useState<ApprovalItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const [tab, setTab] = useState<ApprovalTab>('folder_upload')

  const refresh = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      setItems(await listMyApprovals())
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load approvals.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void refresh()
  }, [refresh])

  const fileApprovals = useMemo(
    () => items.filter((item) => item.approval_type === 'folder_upload'),
    [items],
  )
  const aiApprovals = useMemo(
    () => items.filter((item) => item.approval_type !== 'folder_upload'),
    [items],
  )

  const folderGroups = useMemo<FolderGroup[]>(() => {
    const map = new Map<string, FolderGroup>()
    for (const item of fileApprovals) {
      const existing = map.get(item.folder_id)
      if (existing) {
        existing.total_count += 1
        if (item.can_act) existing.pending_count += 1
      } else {
        map.set(item.folder_id, {
          folder_id: item.folder_id,
          folder_name: item.folder_name || 'Folder',
          project_name: item.project_name || '',
          pending_count: item.can_act ? 1 : 0,
          total_count: 1,
        })
      }
    }
    return Array.from(map.values()).sort((a, b) => b.pending_count - a.pending_count)
  }, [fileApprovals])

  const filteredFolders = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return folderGroups
    return folderGroups.filter(
      (g) =>
        g.folder_name.toLowerCase().includes(q) ||
        g.project_name.toLowerCase().includes(q),
    )
  }, [folderGroups, query])

  const filteredAi = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return aiApprovals
    return aiApprovals.filter(
      (item) =>
        item.file_name.toLowerCase().includes(q) ||
        item.workflow_name.toLowerCase().includes(q) ||
        item.project_name.toLowerCase().includes(q) ||
        item.folder_name.toLowerCase().includes(q) ||
        item.submitted_by_name.toLowerCase().includes(q),
    )
  }, [aiApprovals, query])

  return (
    <div className="members-page">
      <div className="rbac-tabs" role="tablist" aria-label="Approval categories">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'folder_upload'}
          className={`rbac-tab${tab === 'folder_upload' ? ' active' : ''}`}
          onClick={() => setTab('folder_upload')}
        >
          File Approvals ({folderGroups.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'ai_extraction'}
          className={`rbac-tab${tab === 'ai_extraction' ? ' active' : ''}`}
          onClick={() => setTab('ai_extraction')}
        >
          AI Data Validation ({aiApprovals.length})
        </button>
      </div>

      <div className="company-toolbar">
        <div className="cmp-filter-group">
          <div className="cmp-search">
            <label htmlFor={searchId} className="cmp-visually-hidden">
              Search approvals
            </label>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
              <circle cx="11" cy="11" r="6.5" />
              <path d="m16 16 4 4" strokeLinecap="round" />
            </svg>
            <input
              id={searchId}
              type="search"
              className="cmp-input"
              placeholder={tab === 'folder_upload' ? 'Search folders' : 'Search approvals'}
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
            aria-label="Refresh approvals"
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
            <h2>{tab === 'folder_upload' ? 'File Approvals' : 'AI Data Validation'}</h2>
            {!loading ? (
              <span className="cmp-count">
                {tab === 'folder_upload'
                  ? `${filteredFolders.length} ${filteredFolders.length === 1 ? 'folder' : 'folders'}`
                  : `${filteredAi.length} ${filteredAi.length === 1 ? 'request' : 'requests'}`}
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
        ) : tab === 'folder_upload' ? (
          filteredFolders.length === 0 ? (
            <div className="cmp-state">
              <p className="cmp-state-title">
                {query.trim() ? 'No matching folders' : 'No file approvals yet'}
              </p>
              <p className="cmp-state-text">
                {query.trim()
                  ? 'Try a different search term.'
                  : 'Folders with uploaded files awaiting your approval will appear here.'}
              </p>
            </div>
          ) : (
            <div className="cmp-table-wrap">
              <table className="cmp-table">
                <thead>
                  <tr>
                    <th scope="col">Folder Name</th>
                    <th scope="col">Files to Approve</th>
                    <th scope="col" className="cmp-action-col">
                      Action
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {filteredFolders.map((group) => (
                    <tr key={group.folder_id}>
                      <td>
                        <div className="cmp-user-cell">
                          <span className="cmp-user-primary">{group.folder_name}</span>
                          {group.project_name ? (
                            <span className="cmp-user-sub">{group.project_name}</span>
                          ) : null}
                        </div>
                      </td>
                      <td>
                        <span
                          className={
                            group.pending_count > 0 ? 'dms-ai-pill pending' : 'dms-ai-pill saved'
                          }
                        >
                          {group.pending_count}{' '}
                          {group.pending_count === 1 ? 'file' : 'files'}
                        </span>
                      </td>
                      <td className="cmp-action-cell">
                        <div className="cmp-row-actions">
                          <button
                            type="button"
                            className="cmp-row-icon-btn users"
                            title="View files"
                            aria-label={`View files in ${group.folder_name}`}
                            onClick={() =>
                              navigate(`/workspace/my-approvals/folder/${group.folder_id}`, {
                                state: {
                                  folderName: group.folder_name,
                                  projectName: group.project_name,
                                },
                              })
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
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : filteredAi.length === 0 ? (
          <div className="cmp-state">
            <p className="cmp-state-title">
              {query.trim() ? 'No matching approvals' : 'No AI data approvals yet'}
            </p>
            <p className="cmp-state-text">
              {query.trim()
                ? 'Try a different search term.'
                : 'AI-extracted documents awaiting your approval will appear here.'}
            </p>
          </div>
        ) : (
          <div className="cmp-table-wrap">
            <table className="cmp-table">
              <thead>
                <tr>
                  <th scope="col">File Name</th>
                  <th scope="col">Project / Folder</th>
                  <th scope="col">Submitted By</th>
                  <th scope="col">Date</th>
                  <th scope="col">Status</th>
                  <th scope="col" className="cmp-action-col">
                    Action
                  </th>
                </tr>
              </thead>
              <tbody>
                {filteredAi.map((item) => {
                  const badge = statusBadge(item)
                  return (
                    <tr key={item.id}>
                      <td>
                        <span className="cmp-user-primary">{item.file_name}</span>
                      </td>
                      <td>
                        <div className="cmp-user-cell">
                          <span className="cmp-user-primary">{item.project_name || '—'}</span>
                          {item.folder_name ? (
                            <span className="cmp-user-sub">{item.folder_name}</span>
                          ) : null}
                        </div>
                      </td>
                      <td>{item.submitted_by_name || '—'}</td>
                      <td>{formatDate(item.submitted_at)}</td>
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
