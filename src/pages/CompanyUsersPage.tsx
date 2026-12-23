import type { FormEvent } from 'react'
import { useCallback, useEffect, useId, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  createCompanyUser,
  deleteCompanyUser,
  getCompany,
  listCompanyUsers,
  updateCompanyUser,
  type Company,
  type CompanyUser,
} from '../api/companies'
import { useConfirm } from '../components/ConfirmDialog'

function formatDate(value?: string | null): string {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (!parts.length) return '?'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[1][0]).toUpperCase()
}

export default function CompanyUsersPage() {
  const { companyId = '' } = useParams()
  const confirm = useConfirm()
  const searchId = useId()

  const [company, setCompany] = useState<Company | null>(null)
  const [users, setUsers] = useState<CompanyUser[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const [typeFilter, setTypeFilter] = useState('all')
  const [titleFilter, setTitleFilter] = useState('all')

  const [modalMode, setModalMode] = useState<'add' | 'edit' | null>(null)
  const [editingUser, setEditingUser] = useState<CompanyUser | null>(null)
  const [employeeId, setEmployeeId] = useState('')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [jobTitle, setJobTitle] = useState('')
  const [userType, setUserType] = useState('Client Admin')
  const [password, setPassword] = useState('')
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')

  const refresh = useCallback(async () => {
    if (!companyId) return
    setLoading(true)
    setError('')
    try {
      const [companyData, usersData] = await Promise.all([
        getCompany(companyId),
        listCompanyUsers(companyId),
      ])
      setCompany(companyData)
      setUsers(usersData)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load company users.')
    } finally {
      setLoading(false)
    }
  }, [companyId])

  useEffect(() => {
    void refresh()
  }, [refresh])

  useEffect(() => {
    if (!modalMode) return
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') closeModal()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [modalMode])

  function openAddModal() {
    setModalMode('add')
    setEditingUser(null)
    setEmployeeId('')
    setName('')
    setEmail('')
    setJobTitle('')
    setUserType('Client Admin')
    setPassword('')
    setFormError('')
  }

  function openEditModal(user: CompanyUser) {
    setModalMode('edit')
    setEditingUser(user)
    setEmployeeId(user.employee_id || '')
    setName(user.name || '')
    setEmail(user.email || '')
    setJobTitle(user.job_title || '')
    setUserType(user.user_type || 'Client Admin')
    setPassword('')
    setFormError('')
  }

  function closeModal() {
    setModalMode(null)
    setEditingUser(null)
    setFormError('')
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    if (!companyId || saving) return
    setSaving(true)
    setFormError('')
    try {
      if (modalMode === 'edit' && editingUser) {
        await updateCompanyUser(companyId, editingUser.id, {
          employee_id: employeeId.trim(),
          name: name.trim(),
          email: email.trim(),
          job_title: jobTitle.trim(),
          user_type: userType,
          ...(password ? { password } : {}),
        })
      } else {
        await createCompanyUser(companyId, {
          employee_id: employeeId.trim(),
          name: name.trim(),
          email: email.trim(),
          job_title: jobTitle.trim(),
          user_type: userType,
          password,
        })
      }
      closeModal()
      await refresh()
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save employee.')
    } finally {
      setSaving(false)
    }
  }

  async function onDelete(user: CompanyUser) {
    if (!companyId) return
    if (
      !(await confirm({
        title: 'Delete user?',
        message: (
          <>
            <strong>{user.name || user.email}</strong> will be removed and their login will stop
            working immediately.
          </>
        ),
        confirmLabel: 'Delete User',
      }))
    ) {
      return
    }
    setError('')
    try {
      await deleteCompanyUser(companyId, user.id)
      await refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete employee.')
    }
  }

  const typeOptions = useMemo(() => {
    const set = new Set<string>(['Client Admin', 'Standard User'])
    for (const u of users) {
      const val = u.user_type || (u.role === 'admin' ? 'Admin' : 'Member')
      if (val) set.add(val)
    }
    return Array.from(set).sort()
  }, [users])

  const titleOptions = useMemo(() => {
    const set = new Set<string>()
    let hasUnassigned = false
    for (const u of users) {
      const title = (u.job_title || '').trim()
      if (title) set.add(title)
      else hasUnassigned = true
    }
    const sorted = Array.from(set).sort()
    if (hasUnassigned) sorted.push('Unassigned')
    return sorted
  }, [users])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return users.filter((u) => {
      const resolvedType = u.user_type || (u.role === 'admin' ? 'Admin' : 'Member')
      if (typeFilter !== 'all' && resolvedType !== typeFilter) return false

      const resolvedTitle = (u.job_title || '').trim() || 'Unassigned'
      if (titleFilter !== 'all' && resolvedTitle !== titleFilter) return false

      if (!q) return true
      return (
        (u.name || '').toLowerCase().includes(q) ||
        (u.employee_id || '').toLowerCase().includes(q) ||
        (u.email || '').toLowerCase().includes(q) ||
        (u.job_title || '').toLowerCase().includes(q)
      )
    })
  }, [users, query, typeFilter, titleFilter])

  return (
    <div className="members-page">
      <div className="cmp-company-banner">
        <div className="cmp-company-banner-left">
          <span className="cmp-banner-logo" aria-hidden>
            {company?.logo_data_url ? (
              <img src={company.logo_data_url} alt="" />
            ) : (
              <span>{initials(company?.name || 'C')}</span>
            )}
          </span>
          <div className="cmp-banner-meta">
            <h1>{company?.name || 'Company'}</h1>
            <p>Company ID: {company?.id || companyId}</p>
          </div>
        </div>
        <Link to="/admin/companies/new" className="udi-btn udi-btn-ghost cmp-back-btn">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
            <path d="M15 6 9 12l6 6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          Back to Companies
        </Link>
      </div>

      <div className="cmp-stats-row">
        <div className="cmp-stat-tab">
          <span className="cmp-stat-label">Total employees</span>
          <strong className="cmp-stat-value">{loading ? '—' : users.length}</strong>
        </div>
        <div className="cmp-stat-tab">
          <span className="cmp-stat-label">Established</span>
          <strong className="cmp-stat-value">
            {loading ? '—' : formatDate(company?.created_at)}
          </strong>
        </div>
        <div className="cmp-stat-tab">
          <span className="cmp-stat-label">Company reference</span>
          <strong className="cmp-stat-value cmp-stat-mono" title={company?.id || companyId}>
            {(company?.id || companyId).slice(0, 8)}
          </strong>
        </div>
      </div>

      <div className="company-toolbar">
        <div className="cmp-filter-group">
          <div className="cmp-search">
            <label htmlFor={searchId} className="cmp-visually-hidden">
              Search employees
            </label>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
              <circle cx="11" cy="11" r="6.5" />
              <path d="m16 16 4 4" strokeLinecap="round" />
            </svg>
            <input
              id={searchId}
              type="search"
              className="cmp-input"
              placeholder="Search employees"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </div>
          <select
            className="cmp-input cmp-filter-select"
            aria-label="Filter by type"
            value={typeFilter}
            onChange={(event) => setTypeFilter(event.target.value)}
          >
            <option value="all">All Types</option>
            {typeOptions.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
          <select
            className="cmp-input cmp-filter-select"
            aria-label="Filter by job title"
            value={titleFilter}
            onChange={(event) => setTitleFilter(event.target.value)}
          >
            <option value="all">All Titles</option>
            {titleOptions.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        </div>
        <div className="cmp-list-actions">
          <button
            type="button"
            className="cmp-refresh-btn"
            onClick={() => void refresh()}
            disabled={loading}
            aria-label="Refresh employees"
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
              <path
                d="M20 12a8 8 0 1 1-2.34-5.66L20 8.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path d="M20 4v4.5h-4.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
          <button
            type="button"
            className="udi-btn udi-btn-primary cmp-add-btn"
            onClick={openAddModal}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden>
              <path d="M12 5v14M5 12h14" strokeLinecap="round" />
            </svg>
            Add Employee
          </button>
        </div>
      </div>

      <section className="members-card cmp-card cmp-list-card">
        <div className="cmp-list-head">
          <div className="cmp-list-title">
            <h2>Employees</h2>
            {!loading && !error ? (
              <span className="cmp-count">
                {users.length} {users.length === 1 ? 'user' : 'users'}
              </span>
            ) : null}
          </div>
        </div>

        {loading ? (
          <div className="cmp-skeleton" aria-busy="true" aria-label="Loading employees">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="cmp-skeleton-row">
                <span className="cmp-skeleton-block cmp-skeleton-line" />
                <span className="cmp-skeleton-block cmp-skeleton-pill" />
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="cmp-state" role="alert">
            <p className="cmp-state-title">Couldn’t load employees</p>
            <p className="cmp-state-text">{error}</p>
            <button
              type="button"
              className="udi-btn udi-btn-ghost"
              onClick={() => void refresh()}
            >
              Retry
            </button>
          </div>
        ) : users.length === 0 ? (
          <div className="cmp-state">
            <p className="cmp-state-title">No employees added yet</p>
            <p className="cmp-state-text">Click “Add Employee” to create the first user.</p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="cmp-state">
            <p className="cmp-state-title">No matches</p>
            <p className="cmp-state-text">No employee matches “{query.trim()}”.</p>
          </div>
        ) : (
          <div className="cmp-table-wrap">
            <table className="cmp-table">
              <thead>
                <tr>
                  <th scope="col">Name / Employee ID</th>
                  <th scope="col">Email Address</th>
                  <th scope="col">Job Title</th>
                  <th scope="col">Role</th>
                  <th scope="col" className="cmp-action-col">
                    Action
                  </th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((user) => (
                  <tr key={user.id}>
                    <td data-label="Name / Employee ID">
                      <div className="cmp-user-cell">
                        <span className="cmp-user-primary">{user.name || '—'}</span>
                        <span className="cmp-user-sub">
                          ID: {user.employee_id || 'N/A'}
                        </span>
                      </div>
                    </td>
                    <td data-label="Email Address">
                      <span className="cmp-email-cell">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
                          <rect x="3.5" y="5.5" width="17" height="13" rx="2" />
                          <path d="m4.5 7 7.5 5.5L19.5 7" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                        {user.email}
                      </span>
                    </td>
                    <td data-label="Job Title">
                      {user.job_title || '—'}
                    </td>
                    <td data-label="Role">
                      <span className="cmp-role-badge">
                        {user.user_type || (user.role === 'admin' ? 'Admin' : 'Member')}
                      </span>
                    </td>
                    <td className="cmp-action-cell">
                      <div className="cmp-row-actions">
                        <button
                          type="button"
                          className="cmp-row-icon-btn users"
                          onClick={() => openEditModal(user)}
                          aria-label={`Edit ${user.name || user.email}`}
                          title="Edit Employee"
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
                          className="cmp-row-icon-btn delete"
                          onClick={() => void onDelete(user)}
                          aria-label={`Delete ${user.name || user.email}`}
                          title="Delete Employee"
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
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {modalMode ? (
        <div
          className="cmp-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={modalMode === 'edit' ? 'Edit Employee' : 'Add Employee'}
          onClick={(event) => {
            if (event.target === event.currentTarget) closeModal()
          }}
        >
          <div className="cmp-modal cmp-modal-wide">
            <section className="members-card cmp-card">
              <div className="cmp-card-head cmp-card-head-row">
                <h2>{modalMode === 'edit' ? 'Edit Employee' : 'Add Employee'}</h2>
                <button
                  type="button"
                  className="cmp-icon-btn"
                  onClick={closeModal}
                  disabled={saving}
                  aria-label="Close modal"
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
                    <path d="M6 6l12 12M18 6 6 18" strokeLinecap="round" />
                  </svg>
                </button>
              </div>

              {formError ? (
                <div className="cmp-alert error" role="alert">
                  <div className="cmp-alert-body">
                    <span>{formError}</span>
                  </div>
                </div>
              ) : null}

              <form className="cmp-form" onSubmit={(event) => void onSubmit(event)}>
                <div className="cmp-user-form-grid">
                  <div className="cmp-field">
                    <label className="cmp-label">Employee ID *</label>
                    <input
                      className="cmp-input"
                      required
                      value={employeeId}
                      onChange={(event) => setEmployeeId(event.target.value)}
                      placeholder="EMP-001"
                    />
                  </div>
                  <div className="cmp-field">
                    <label className="cmp-label">Name *</label>
                    <input
                      className="cmp-input"
                      required
                      value={name}
                      onChange={(event) => setName(event.target.value)}
                      placeholder="Jane Doe"
                    />
                  </div>
                  <div className="cmp-field">
                    <label className="cmp-label">Email Address *</label>
                    <input
                      className="cmp-input"
                      type="email"
                      required
                      value={email}
                      onChange={(event) => setEmail(event.target.value)}
                      placeholder="jane@company.com"
                    />
                  </div>
                  <div className="cmp-field">
                    <label className="cmp-label">Job Title</label>
                    <input
                      className="cmp-input"
                      value={jobTitle}
                      onChange={(event) => setJobTitle(event.target.value)}
                      placeholder="e.g. Financial Analyst"
                    />
                  </div>
                  <div className="cmp-field">
                    <label className="cmp-label">Type *</label>
                    <select
                      className="cmp-input"
                      required
                      value={userType}
                      onChange={(event) => setUserType(event.target.value)}
                    >
                      <option value="Client Admin">Client Admin</option>
                      <option value="Standard User">Standard User</option>
                    </select>
                  </div>
                  <div className="cmp-field">
                    <label className="cmp-label">
                      {modalMode === 'edit' ? 'New Password (optional)' : 'Password *'}
                    </label>
                    <input
                      className="cmp-input"
                      type="text"
                      required={modalMode === 'add'}
                      minLength={8}
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                      placeholder={
                        modalMode === 'edit'
                          ? 'Leave blank to keep current password'
                          : 'At least 8 characters'
                      }
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  className="udi-btn udi-btn-primary cmp-submit"
                  disabled={saving}
                >
                  {saving
                    ? 'Saving…'
                    : modalMode === 'edit'
                      ? 'Save Changes'
                      : 'Add Employee'}
                </button>
              </form>
            </section>
          </div>
        </div>
      ) : null}
    </div>
  )
}
