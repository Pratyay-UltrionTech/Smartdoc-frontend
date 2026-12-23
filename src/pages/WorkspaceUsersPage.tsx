import type { FormEvent } from 'react'
import { useCallback, useEffect, useId, useMemo, useState } from 'react'
import {
  createWorkspaceUser,
  deleteWorkspaceUser,
  listWorkspaceUsers,
  updateWorkspaceUser,
  type Company,
  type CompanyUser,
} from '../api/companies'
import { useConfirm } from '../components/ConfirmDialog'

export default function WorkspaceUsersPage() {
  const confirm = useConfirm()
  const searchId = useId()
  const empIdField = useId()
  const nameField = useId()
  const emailField = useId()
  const jobTitleField = useId()
  const userTypeField = useId()
  const passwordField = useId()

  const [company, setCompany] = useState<Company | null>(null)
  const [users, setUsers] = useState<CompanyUser[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const [jobTitleFilter, setJobTitleFilter] = useState('all')

  const [modalOpen, setModalOpen] = useState(false)
  const [editingUser, setEditingUser] = useState<CompanyUser | null>(null)
  const [employeeId, setEmployeeId] = useState('')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [jobTitle, setJobTitle] = useState('')
  const [password, setPassword] = useState('')
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')

  const refresh = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const data = await listWorkspaceUsers()
      setCompany(data.company)
      setUsers(data.items)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load users.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void refresh()
  }, [refresh])

  useEffect(() => {
    if (!modalOpen) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !saving) setModalOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [modalOpen, saving])

  function openAddModal() {
    setEditingUser(null)
    setEmployeeId('')
    setName('')
    setEmail('')
    setJobTitle('')
    setPassword('')
    setFormError('')
    setModalOpen(true)
  }

  function openEditModal(user: CompanyUser) {
    setEditingUser(user)
    setEmployeeId(user.employee_id || '')
    setName(user.name || '')
    setEmail(user.email || '')
    setJobTitle(user.job_title || '')
    setPassword('')
    setFormError('')
    setModalOpen(true)
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaving(true)
    setFormError('')
    try {
      if (editingUser) {
        const updated = await updateWorkspaceUser(editingUser.id, {
          employee_id: employeeId.trim(),
          name: name.trim(),
          email: email.trim(),
          job_title: jobTitle.trim(),
          ...(password.trim() ? { password } : {}),
        })
        setUsers((prev) => prev.map((u) => (u.id === updated.id ? updated : u)))
      } else {
        const created = await createWorkspaceUser({
          employee_id: employeeId.trim(),
          name: name.trim(),
          email: email.trim(),
          job_title: jobTitle.trim(),
          password,
        })
        setUsers((prev) => [created, ...prev])
      }
      setModalOpen(false)
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save user.')
    } finally {
      setSaving(false)
    }
  }

  async function onDelete(user: CompanyUser) {
    const ok = await confirm({
      title: 'Delete user?',
      message: (
        <>
          <strong>{user.name || user.email}</strong> will be removed and their login will stop
          working immediately.
        </>
      ),
      confirmLabel: 'Delete User',
    })
    if (!ok) return
    setError('')
    try {
      await deleteWorkspaceUser(user.id)
      setUsers((prev) => prev.filter((u) => u.id !== user.id))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete user.')
    }
  }

  const jobTitleOptions = useMemo(() => {
    const set = new Set<string>()
    for (const u of users) {
      if (u.job_title?.trim()) set.add(u.job_title.trim())
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b))
  }, [users])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return users.filter((u) => {
      if (jobTitleFilter !== 'all' && (u.job_title || '').trim() !== jobTitleFilter) {
        return false
      }
      if (!q) return true
      return (
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        (u.employee_id || '').toLowerCase().includes(q) ||
        (u.job_title || '').toLowerCase().includes(q)
      )
    })
  }, [users, query, jobTitleFilter])

  const canSubmit = editingUser
    ? Boolean(employeeId.trim() && name.trim() && email.trim() && (!password || password.length >= 8))
    : Boolean(employeeId.trim() && name.trim() && email.trim() && password.length >= 8)

  return (
    <div className="members-page">
      <div className="company-toolbar">
        <div className="cmp-filter-group">
          <div className="cmp-search">
            <label htmlFor={searchId} className="cmp-visually-hidden">
              Search users
            </label>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
              <circle cx="11" cy="11" r="6.5" />
              <path d="m16 16 4 4" strokeLinecap="round" />
            </svg>
            <input
              id={searchId}
              type="search"
              className="cmp-input"
              placeholder="Search users"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </div>
          <select
            className="cmp-input cmp-filter-select"
            aria-label="Filter by job title"
            value={jobTitleFilter}
            onChange={(event) => setJobTitleFilter(event.target.value)}
          >
            <option value="all">All Titles</option>
            {jobTitleOptions.map((opt) => (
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
            aria-label="Refresh users"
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
          <button type="button" className="udi-btn udi-btn-primary cmp-add-btn" onClick={openAddModal}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden>
              <path d="M12 5v14M5 12h14" strokeLinecap="round" />
            </svg>
            Add User
          </button>
        </div>
      </div>

      <section className="members-card cmp-card cmp-list-card">
        <div className="cmp-list-head">
          <div className="cmp-list-title">
            <h2>{company?.name ? `${company.name} Users` : 'Users'}</h2>
            {!loading && !error ? (
              <span className="cmp-count">
                {users.length} {users.length === 1 ? 'user' : 'users'}
              </span>
            ) : null}
          </div>
        </div>

        {loading ? (
          <div className="cmp-skeleton" aria-busy="true" aria-label="Loading users">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="cmp-skeleton-row">
                <span className="cmp-skeleton-block cmp-skeleton-line" />
                <span className="cmp-skeleton-block cmp-skeleton-pill" />
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="cmp-state" role="alert">
            <p className="cmp-state-title">Couldn’t load users</p>
            <p className="cmp-state-text">{error}</p>
            <button type="button" className="udi-btn udi-btn-ghost" onClick={() => void refresh()}>
              Retry
            </button>
          </div>
        ) : users.length === 0 ? (
          <div className="cmp-state">
            <p className="cmp-state-title">No users added yet</p>
            <p className="cmp-state-text">Click “Add User” to create the first Standard User.</p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="cmp-state">
            <p className="cmp-state-title">No matches</p>
            <p className="cmp-state-text">No user matches your search or filter.</p>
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
                        <span className="cmp-user-sub">ID: {user.employee_id || 'N/A'}</span>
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
                        {user.user_type || (user.role === 'admin' ? 'Admin' : 'Standard User')}
                      </span>
                    </td>
                    <td className="cmp-action-cell">
                      <div className="cmp-row-actions">
                        <button
                          type="button"
                          className="cmp-row-icon-btn users"
                          onClick={() => openEditModal(user)}
                          aria-label={`Edit ${user.name || user.email}`}
                          title="Edit User"
                        >
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden>
                            <path d="M16.5 4.5 19.5 7.5 8 19H5v-3L16.5 4.5Z" strokeLinejoin="round" />
                          </svg>
                        </button>
                        <button
                          type="button"
                          className="cmp-row-icon-btn delete"
                          onClick={() => void onDelete(user)}
                          aria-label={`Delete ${user.name || user.email}`}
                          title="Delete User"
                        >
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden>
                            <path d="M4.5 6.5h15M9.5 6.5V4.8a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1v1.7" strokeLinecap="round" />
                            <path d="M6.5 6.5 7.4 19a1.5 1.5 0 0 0 1.5 1.4h6.2a1.5 1.5 0 0 0 1.5-1.4l.9-12.5" strokeLinejoin="round" />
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

      {modalOpen ? (
        <div
          className="cmp-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={editingUser ? 'Edit User' : 'Add User'}
          onClick={(event) => {
            if (event.target === event.currentTarget && !saving) setModalOpen(false)
          }}
        >
          <div className="cmp-modal cmp-user-modal">
            <section className="members-card cmp-card">
              <div className="cmp-card-head cmp-card-head-row">
                <h2>{editingUser ? 'Edit User' : 'Add User'}</h2>
                <button
                  type="button"
                  className="cmp-icon-btn"
                  onClick={() => !saving && setModalOpen(false)}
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

              <form className="cmp-form" autoComplete="off" onSubmit={(event) => void onSubmit(event)}>
                <div className="cmp-user-form-grid">
                  <div className="cmp-field">
                    <label className="cmp-label" htmlFor={empIdField}>
                      Employee ID *
                    </label>
                    <input
                      id={empIdField}
                      type="text"
                      className="cmp-input"
                      placeholder="EMP-001"
                      autoComplete="off"
                      required
                      value={employeeId}
                      onChange={(event) => setEmployeeId(event.target.value)}
                      disabled={saving}
                    />
                  </div>

                  <div className="cmp-field">
                    <label className="cmp-label" htmlFor={nameField}>
                      Name *
                    </label>
                    <input
                      id={nameField}
                      type="text"
                      className="cmp-input"
                      placeholder="Jane Doe"
                      autoComplete="off"
                      required
                      value={name}
                      onChange={(event) => setName(event.target.value)}
                      disabled={saving}
                    />
                  </div>

                  <div className="cmp-field">
                    <label className="cmp-label" htmlFor={emailField}>
                      Email Address *
                    </label>
                    <input
                      id={emailField}
                      type="email"
                      className="cmp-input"
                      placeholder="jane@company.com"
                      autoComplete="off"
                      required
                      value={email}
                      onChange={(event) => setEmail(event.target.value)}
                      disabled={saving}
                    />
                  </div>

                  <div className="cmp-field">
                    <label className="cmp-label" htmlFor={jobTitleField}>
                      Job Title
                    </label>
                    <input
                      id={jobTitleField}
                      type="text"
                      className="cmp-input"
                      placeholder="e.g. Financial Analyst"
                      autoComplete="off"
                      value={jobTitle}
                      onChange={(event) => setJobTitle(event.target.value)}
                      disabled={saving}
                    />
                  </div>

                  <div className="cmp-field">
                    <label className="cmp-label" htmlFor={userTypeField}>
                      Type *
                    </label>
                    <select
                      id={userTypeField}
                      className="cmp-input"
                      value="Standard User"
                      disabled
                    >
                      <option value="Standard User">Standard User</option>
                    </select>
                  </div>

                  <div className="cmp-field">
                    <label className="cmp-label" htmlFor={passwordField}>
                      {editingUser ? 'New Password (optional)' : 'Password *'}
                    </label>
                    <input
                      id={passwordField}
                      type="password"
                      className="cmp-input"
                      placeholder={editingUser ? 'Leave blank to keep current' : 'At least 8 characters'}
                      autoComplete="new-password"
                      required={!editingUser}
                      minLength={8}
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                      disabled={saving}
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  className="udi-btn udi-btn-primary cmp-submit"
                  disabled={!canSubmit || saving}
                >
                  {saving ? (
                    <>
                      <span className="cmp-spinner" aria-hidden />
                      Saving…
                    </>
                  ) : editingUser ? (
                    'Save Changes'
                  ) : (
                    'Add User'
                  )}
                </button>
              </form>
            </section>
          </div>
        </div>
      ) : null}
    </div>
  )
}
