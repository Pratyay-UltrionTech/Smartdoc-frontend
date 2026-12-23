import { useId, useMemo, useState } from 'react'
import type { Company } from '../../api/companies'

type CompanyListProps = {
  companies: Company[]
  loading: boolean
  error: string
  busyCompanyId?: string | null
  onRetry: () => void
  onAddClick: () => void
  onEditClick: (company: Company) => void
  onUsersClick: (company: Company) => void
  onUsageClick: (company: Company) => void
  onToggleStatus: (company: Company) => void
  onDelete: (company: Company) => void
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (!parts.length) return '?'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[1][0]).toUpperCase()
}

function formatDate(value?: string | null): string {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })
}

function CompanyLogo({ company }: { company: Company }) {
  return (
    <span className="cmp-avatar" aria-hidden>
      {company.logo_data_url ? (
        <img src={company.logo_data_url} alt="" />
      ) : (
        <span>{initials(company.name)}</span>
      )}
    </span>
  )
}

function StatusBadge({ status }: { status: Company['status'] }) {
  return (
    <span className={`company-badge ${status === 'active' ? 'active' : 'stopped'}`}>
      {status === 'active' ? 'Active' : 'Stopped'}
    </span>
  )
}

export default function CompanyList({
  companies,
  loading,
  error,
  busyCompanyId,
  onRetry,
  onAddClick,
  onEditClick,
  onUsersClick,
  onUsageClick,
  onToggleStatus,
  onDelete,
}: CompanyListProps) {
  const titleId = useId()
  const searchId = useId()
  const [query, setQuery] = useState('')

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return q ? companies.filter((c) => c.name.toLowerCase().includes(q)) : companies
  }, [companies, query])

  const countLabel = `${companies.length} ${companies.length === 1 ? 'company' : 'companies'}`

  return (
    <>
      <div className="company-toolbar">
        {companies.length > 0 ? (
          <div className="cmp-search">
            <label htmlFor={searchId} className="cmp-visually-hidden">
              Search companies by name
            </label>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
              <circle cx="11" cy="11" r="6.5" />
              <path d="m16 16 4 4" strokeLinecap="round" />
            </svg>
            <input
              id={searchId}
              type="search"
              className="cmp-input"
              placeholder="Search by name"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </div>
        ) : null}
        <div className="cmp-list-actions">
          <button
            type="button"
            className="cmp-refresh-btn"
            onClick={onRetry}
            disabled={loading}
            aria-label="Refresh companies"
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
          <button type="button" className="udi-btn udi-btn-primary cmp-add-btn" onClick={onAddClick}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden>
              <path d="M12 5v14M5 12h14" strokeLinecap="round" />
            </svg>
            Add Company
          </button>
        </div>
      </div>

      <section className="members-card cmp-card cmp-list-card" aria-labelledby={titleId}>
        <div className="cmp-list-head">
          <div className="cmp-list-title">
            <h2 id={titleId}>Registered Companies</h2>
            {!loading && !error ? <span className="cmp-count">{countLabel}</span> : null}
          </div>
        </div>

        {loading ? (
          <div className="cmp-skeleton" aria-busy="true" aria-label="Loading companies">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="cmp-skeleton-row">
                <span className="cmp-skeleton-block cmp-skeleton-avatar" />
                <span className="cmp-skeleton-block cmp-skeleton-line" />
                <span className="cmp-skeleton-block cmp-skeleton-pill" />
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="cmp-state" role="alert">
            <span className="cmp-state-icon error" aria-hidden>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                <circle cx="12" cy="12" r="9" />
                <path d="M12 7.5v5.5M12 16.5h.01" strokeLinecap="round" />
              </svg>
            </span>
            <p className="cmp-state-title">Couldn’t load companies</p>
            <p className="cmp-state-text">{error}</p>
            <button type="button" className="udi-btn udi-btn-ghost" onClick={onRetry}>
              Retry
            </button>
          </div>
        ) : companies.length === 0 ? (
          <div className="cmp-state">
            <span className="cmp-state-icon" aria-hidden>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                <path d="M4.5 20.5V6.5a1 1 0 0 1 1-1h7a1 1 0 0 1 1 1v14" />
                <path d="M13.5 10.5h5a1 1 0 0 1 1 1v9" />
                <path d="M3 20.5h18M7.5 9h3M7.5 12.5h3M7.5 16h3M16 14h1M16 17h1" strokeLinecap="round" />
              </svg>
            </span>
            <p className="cmp-state-title">No companies added yet</p>
            <p className="cmp-state-text">Companies you add will appear here.</p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="cmp-state">
            <p className="cmp-state-title">No matches</p>
            <p className="cmp-state-text">No company matches “{query.trim()}”.</p>
          </div>
        ) : (
          <div className="cmp-table-wrap">
            <table className="cmp-table">
              <thead>
                <tr>
                  <th scope="col">Logo</th>
                  <th scope="col">Company Name</th>
                  <th scope="col">Status</th>
                  <th scope="col">Users</th>
                  <th scope="col">Created</th>
                  <th scope="col" className="cmp-action-col">
                    Action
                  </th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((company) => {
                  const isBusy = busyCompanyId === company.id
                  const isActive = company.status === 'active'
                  return (
                    <tr key={company.id}>
                      <td data-label="Logo">
                        <CompanyLogo company={company} />
                      </td>
                      <td data-label="Company" className="cmp-name-cell">
                        {company.name}
                      </td>
                      <td data-label="Status">
                        <StatusBadge status={company.status} />
                      </td>
                      <td data-label="Users">{company.user_count}</td>
                      <td data-label="Created">{formatDate(company.created_at)}</td>
                      <td className="cmp-action-cell">
                        <div className="cmp-row-actions">
                          <button
                            type="button"
                            className="cmp-row-icon-btn users"
                            disabled={isBusy}
                            onClick={() => onEditClick(company)}
                            aria-label={`Edit ${company.name}`}
                            title="Edit Company"
                          >
                            <svg
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="1.9"
                              aria-hidden
                            >
                              <path
                                d="M16.5 4.5 19.5 7.5 8 19H5v-3L16.5 4.5Z"
                                strokeLinejoin="round"
                              />
                            </svg>
                          </button>

                          <button
                            type="button"
                            className="cmp-row-icon-btn users"
                            disabled={isBusy}
                            onClick={() => onUsersClick(company)}
                            aria-label={`Manage users for ${company.name}`}
                            title="Add / Manage Users"
                          >
                            <svg
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="1.9"
                              aria-hidden
                            >
                              <circle cx="9.5" cy="7.5" r="3.2" />
                              <path
                                d="M3.5 19c.6-3.2 3-5 6-5s5.4 1.8 6 5"
                                strokeLinecap="round"
                              />
                              <path d="M18.5 8v5M16 10.5h5" strokeLinecap="round" />
                            </svg>
                          </button>

                          <button
                            type="button"
                            className="cmp-row-icon-btn users"
                            disabled={isBusy}
                            onClick={() => onUsageClick(company)}
                            aria-label={`View usage and cost for ${company.name}`}
                            title="Usage & Cost"
                          >
                            <svg
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="1.9"
                              aria-hidden
                            >
                              <path d="M4 20h16" strokeLinecap="round" />
                              <path d="M7 16v-5M12 16V7M17 16v-8" strokeLinecap="round" />
                            </svg>
                          </button>

                          <button
                            type="button"
                            className={`cmp-row-icon-btn ${isActive ? 'stop' : 'activate'}`}
                            disabled={isBusy}
                            onClick={() => onToggleStatus(company)}
                            aria-label={
                              isActive ? `Stop ${company.name}` : `Activate ${company.name}`
                            }
                            title={isActive ? 'Stop Company' : 'Activate Company'}
                          >
                            {isActive ? (
                              <svg
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="1.9"
                                aria-hidden
                              >
                                <circle cx="12" cy="12" r="8.5" />
                                <rect
                                  x="9"
                                  y="9"
                                  width="6"
                                  height="6"
                                  rx="1"
                                  fill="currentColor"
                                  stroke="none"
                                />
                              </svg>
                            ) : (
                              <svg
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="1.9"
                                aria-hidden
                              >
                                <circle cx="12" cy="12" r="8.5" />
                                <path
                                  d="M10 8.8 15.5 12 10 15.2V8.8Z"
                                  fill="currentColor"
                                  stroke="none"
                                />
                              </svg>
                            )}
                          </button>

                          <button
                            type="button"
                            className="cmp-row-icon-btn delete"
                            disabled={isBusy}
                            onClick={() => onDelete(company)}
                            aria-label={`Delete ${company.name}`}
                            title="Delete Company"
                          >
                            <svg
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="1.9"
                              aria-hidden
                            >
                              <path
                                d="M4.5 6.5h15M9.5 6.5V4.8a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1v1.7"
                                strokeLinecap="round"
                              />
                              <path
                                d="M6.5 6.5 7.4 19a1.5 1.5 0 0 0 1.5 1.4h6.2a1.5 1.5 0 0 0 1.5-1.4l.9-12.5"
                                strokeLinejoin="round"
                              />
                              <path d="M10 11v5.5M14 11v5.5" strokeLinecap="round" />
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
    </>
  )
}
