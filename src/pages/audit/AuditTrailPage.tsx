import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  AUDIT_ACTIONS,
  AUDIT_MODULES,
  fetchAuditLogs,
  fetchAuditSummary,
  type AuditLogItem,
  type AuditSummary,
} from '../../api/audit'

const PAGE_SIZE = 15

const EMPTY_SUMMARY: AuditSummary = {
  total_events: 0,
  uploads: 0,
  comparisons: 0,
  logins: 0,
  pii_scans: 0,
}

function formatTimestamp(value: string): string {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  })
}

export default function AuditTrailPage() {
  const [summary, setSummary] = useState<AuditSummary>(EMPTY_SUMMARY)
  const [items, setItems] = useState<AuditLogItem[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [action, setAction] = useState('')
  const [module, setModule] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const totalPages = useMemo(() => Math.max(1, Math.ceil(total / PAGE_SIZE)), [total])

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [summaryResult, logsResult] = await Promise.all([
        fetchAuditSummary(),
        fetchAuditLogs({
          page,
          limit: PAGE_SIZE,
          action: action || undefined,
          module: module || undefined,
        }),
      ])
      setSummary(summaryResult)
      setItems(logsResult.items)
      setTotal(logsResult.total)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load audit trail.')
    } finally {
      setLoading(false)
    }
  }, [page, action, module])

  useEffect(() => {
    void load()
  }, [load])

  return (
    <div className="audit-page">
      <div className="audit-toolbar">
        <p className="audit-toolbar-note">
          {loading
            ? 'Loading activity…'
            : `${total} event${total === 1 ? '' : 's'} recorded`}
          {error ? ` · ${error}` : ''}
        </p>
        <button
          type="button"
          className="udi-btn udi-btn-ghost"
          onClick={() => void load()}
          disabled={loading}
        >
          Refresh
        </button>
      </div>

      <section className="an-cards audit-cards" aria-label="Audit summary">
        <article className="an-card">
          <p className="an-card-label">Total Events</p>
          <p className="an-card-value">{summary.total_events}</p>
        </article>
        <article className="an-card">
          <p className="an-card-label">Uploads</p>
          <p className="an-card-value">{summary.uploads}</p>
        </article>
        <article className="an-card">
          <p className="an-card-label">Comparisons</p>
          <p className="an-card-value">{summary.comparisons}</p>
        </article>
        <article className="an-card">
          <p className="an-card-label">Logins</p>
          <p className="an-card-value">{summary.logins}</p>
        </article>
        <article className="an-card">
          <p className="an-card-label">PII Scans</p>
          <p className="an-card-value">{summary.pii_scans}</p>
        </article>
      </section>

      <section className="an-panel audit-log-panel">
        <div className="audit-panel-toolbar">
          <div>
            <h3>Activity log</h3>
            <p>Filter by action or module, then browse paginated events.</p>
          </div>
          <div className="audit-filters">
            <label className="audit-filter-field">
              <span>Action</span>
              <select
                value={action}
                onChange={(event) => {
                  setPage(1)
                  setAction(event.target.value)
                }}
              >
                <option value="">All actions</option>
                {AUDIT_ACTIONS.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </label>
            <label className="audit-filter-field">
              <span>Module</span>
              <select
                value={module}
                onChange={(event) => {
                  setPage(1)
                  setModule(event.target.value)
                }}
              >
                <option value="">All modules</option>
                {AUDIT_MODULES.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>

        <div className="audit-table-scroll">
          <table className="an-table">
            <thead>
              <tr>
                <th>Timestamp</th>
                <th>User</th>
                <th>Module</th>
                <th>Action</th>
                <th>Document</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {!loading && items.length === 0 ? (
                <tr>
                  <td colSpan={6} className="an-table-empty">
                    No audit events match the current filters.
                  </td>
                </tr>
              ) : null}
              {items.map((item) => (
                <tr key={item.id}>
                  <td>{formatTimestamp(item.timestamp)}</td>
                  <td>{item.user_email || '—'}</td>
                  <td>{item.module || '—'}</td>
                  <td>
                    <span className="audit-action-chip">{item.action}</span>
                  </td>
                  <td className="audit-doc-cell">{item.document_name || '—'}</td>
                  <td>
                    <span
                      className={`audit-status ${
                        item.status === 'SUCCESS' ? 'ok' : 'fail'
                      }`}
                    >
                      {item.status || '—'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="audit-pagination">
          <button
            type="button"
            className="udi-btn udi-btn-ghost"
            disabled={loading || page <= 1}
            onClick={() => setPage((value) => Math.max(1, value - 1))}
          >
            Previous
          </button>
          <span>
            Page {page} of {totalPages}
          </span>
          <button
            type="button"
            className="udi-btn udi-btn-ghost"
            disabled={loading || page >= totalPages}
            onClick={() => setPage((value) => Math.min(totalPages, value + 1))}
          >
            Next
          </button>
        </div>
      </section>
    </div>
  )
}
