import { useCallback, useEffect, useMemo, useState } from 'react'
import type { ReadWriteAccess } from '../api/auth'
import {
  getRbacOverview,
  saveAiAccess,
  saveProjectAccess,
  saveToolAccess,
  saveWorkflowAccess,
  type RbacOverview,
  type RbacProject,
  type RbacTool,
  type RbacUser,
} from '../api/rbac'
import { useAuth } from '../auth/AuthContext'

type Tab = 'tools' | 'projects' | 'workflow' | 'ai'

type AssignTarget =
  | { kind: 'tool'; tool: RbacTool }
  | { kind: 'project'; project: RbacProject }

const TABS: Array<{ id: Tab; label: string }> = [
  { id: 'tools', label: 'Tools' },
  { id: 'projects', label: 'Projects' },
  { id: 'workflow', label: 'Workflow' },
  { id: 'ai', label: 'AI Access' },
]

const TAB_TITLES: Record<Tab, string> = {
  tools: 'Tool Access',
  projects: 'Project Access',
  workflow: 'Workflow Access',
  ai: 'AI Access',
}

const TAB_HINTS: Record<Tab, string> = {
  tools: 'Users only see the tools assigned to them in their sidebar.',
  projects:
    'Read lets a user view and download files. Write also lets them upload, update, delete, and create folders.',
  workflow: 'Read lets a user view workflows. Write also lets them create and edit workflows.',
  ai: 'Only Client Admins ticked here see the Add AI option on project folders.',
}

function setRead(prev: ReadWriteAccess | undefined, read: boolean): ReadWriteAccess {
  return { read, write: read ? Boolean(prev?.write) : false }
}

function setWrite(prev: ReadWriteAccess | undefined, write: boolean): ReadWriteAccess {
  return { read: write ? true : Boolean(prev?.read), write }
}

function countRead(access: Record<string, ReadWriteAccess>): number {
  return Object.values(access).filter((rw) => rw.read).length
}

function UserCell({ user }: { user: RbacUser }) {
  return (
    <div className="cmp-user-cell">
      <span className="cmp-user-primary">{user.name}</span>
      <span className="cmp-user-sub">{user.email}</span>
    </div>
  )
}

function ReadWriteCells({
  value,
  onChange,
  disabled,
  label,
}: {
  value: ReadWriteAccess | undefined
  onChange: (next: ReadWriteAccess) => void
  disabled?: boolean
  label: string
}) {
  return (
    <>
      <td className="rbac-check-cell">
        <input
          type="checkbox"
          className="rbac-checkbox"
          aria-label={`Read access for ${label}`}
          checked={Boolean(value?.read)}
          disabled={disabled}
          onChange={(event) => onChange(setRead(value, event.target.checked))}
        />
      </td>
      <td className="rbac-check-cell">
        <input
          type="checkbox"
          className="rbac-checkbox"
          aria-label={`Write access for ${label}`}
          checked={Boolean(value?.write)}
          disabled={disabled}
          onChange={(event) => onChange(setWrite(value, event.target.checked))}
        />
      </td>
    </>
  )
}

export default function RbacPage() {
  const { refresh: refreshMe } = useAuth()
  const [tab, setTab] = useState<Tab>('tools')
  const [data, setData] = useState<RbacOverview | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const [assignTarget, setAssignTarget] = useState<AssignTarget | null>(null)
  const [toolDraft, setToolDraft] = useState<Record<string, boolean>>({})
  const [rwDraft, setRwDraft] = useState<Record<string, ReadWriteAccess>>({})
  const [savingAssign, setSavingAssign] = useState(false)
  const [assignError, setAssignError] = useState('')

  const [workflowDraft, setWorkflowDraft] = useState<Record<string, ReadWriteAccess>>({})
  const [savingWorkflow, setSavingWorkflow] = useState(false)

  const [aiDraft, setAiDraft] = useState<Record<string, boolean>>({})
  const [savingAi, setSavingAi] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const overview = await getRbacOverview()
      setData(overview)
      setWorkflowDraft(overview.workflow)
      setAiDraft(overview.ai || {})
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load access settings.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  useEffect(() => {
    if (!notice) return
    const timer = window.setTimeout(() => setNotice(''), 3000)
    return () => window.clearTimeout(timer)
  }, [notice])

  const users = data?.users || []

  const workflowDirty = useMemo(() => {
    if (!data) return false
    return users.some((u) => {
      const a = data.workflow[u.id]
      const b = workflowDraft[u.id]
      return Boolean(a?.read) !== Boolean(b?.read) || Boolean(a?.write) !== Boolean(b?.write)
    })
  }, [data, users, workflowDraft])

  const clientAdmins = useMemo(() => users.filter((u) => u.user_type === 'Client Admin'), [users])

  const aiDirty = useMemo(
    () => clientAdmins.some((u) => Boolean(data?.ai?.[u.id]) !== Boolean(aiDraft[u.id])),
    [clientAdmins, data, aiDraft],
  )

  async function onSaveAi() {
    setSavingAi(true)
    setError('')
    try {
      await saveAiAccess(aiDraft)
      setNotice('Add AI access updated.')
      await load()
      await refreshMe()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save AI access.')
    } finally {
      setSavingAi(false)
    }
  }

  function openToolAssign(tool: RbacTool) {
    setAssignTarget({ kind: 'tool', tool })
    setToolDraft({ ...tool.access })
    setAssignError('')
  }

  function openProjectAssign(project: RbacProject) {
    setAssignTarget({ kind: 'project', project })
    setRwDraft({ ...project.access })
    setAssignError('')
  }

  async function onSaveAssign() {
    if (!assignTarget) return
    setSavingAssign(true)
    setAssignError('')
    try {
      if (assignTarget.kind === 'tool') {
        await saveToolAccess(assignTarget.tool.key, toolDraft)
        setNotice(`Access updated for ${assignTarget.tool.name}.`)
      } else {
        await saveProjectAccess(assignTarget.project.id, rwDraft)
        setNotice(`Access updated for ${assignTarget.project.name}.`)
      }
      setAssignTarget(null)
      await load()
      await refreshMe()
    } catch (err) {
      setAssignError(err instanceof Error ? err.message : 'Unable to save access.')
    } finally {
      setSavingAssign(false)
    }
  }

  async function onSaveWorkflow() {
    setSavingWorkflow(true)
    setError('')
    try {
      await saveWorkflowAccess(workflowDraft)
      setNotice('Workflow access updated.')
      await load()
      await refreshMe()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save workflow access.')
    } finally {
      setSavingWorkflow(false)
    }
  }

  function renderSkeleton() {
    return (
      <div className="cmp-skeleton" aria-busy="true">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="cmp-skeleton-row">
            <span className="cmp-skeleton-block cmp-skeleton-line" />
            <span className="cmp-skeleton-block cmp-skeleton-pill" />
          </div>
        ))}
      </div>
    )
  }

  function renderNoUsers() {
    return (
      <div className="cmp-state">
        <p className="cmp-state-title">No users yet</p>
        <p className="cmp-state-text">Add users from the Add User page before assigning access.</p>
      </div>
    )
  }

  function renderTools() {
    if (!data) return null
    return (
      <div className="cmp-table-wrap">
        <table className="cmp-table">
          <thead>
            <tr>
              <th scope="col">Tool</th>
              <th scope="col">Users with Access</th>
              <th scope="col" className="cmp-action-col">
                Action
              </th>
            </tr>
          </thead>
          <tbody>
            {data.tools.map((tool) => {
              const count = users.filter((u) => tool.access[u.id]).length
              return (
                <tr key={tool.key}>
                  <td className="cmp-name-cell">{tool.name}</td>
                  <td>
                    {count} of {users.length}
                  </td>
                  <td className="cmp-action-cell">
                    <button
                      type="button"
                      className="udi-btn udi-btn-ghost rbac-assign-btn"
                      onClick={() => openToolAssign(tool)}
                    >
                      Assign
                    </button>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    )
  }

  function renderProjects() {
    if (!data) return null
    if (data.projects.length === 0) {
      return (
        <div className="cmp-state">
          <p className="cmp-state-title">No projects yet</p>
          <p className="cmp-state-text">Create a project from the Project page to assign access.</p>
        </div>
      )
    }
    return (
      <div className="cmp-table-wrap">
        <table className="cmp-table">
          <thead>
            <tr>
              <th scope="col">Project</th>
              <th scope="col">Users with Access</th>
              <th scope="col" className="cmp-action-col">
                Action
              </th>
            </tr>
          </thead>
          <tbody>
            {data.projects.map((project) => (
              <tr key={project.id}>
                <td className="cmp-name-cell">{project.name}</td>
                <td>
                  {countRead(project.access)} of {users.length}
                </td>
                <td className="cmp-action-cell">
                  <button
                    type="button"
                    className="udi-btn udi-btn-ghost rbac-assign-btn"
                    onClick={() => openProjectAssign(project)}
                  >
                    Assign
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    )
  }

  function renderWorkflow() {
    if (!data) return null
    if (users.length === 0) return renderNoUsers()
    return (
      <>
        <div className="cmp-table-wrap">
          <table className="cmp-table">
            <thead>
              <tr>
                <th scope="col">Name</th>
                <th scope="col">Role</th>
                <th scope="col" className="rbac-check-cell">
                  Read
                </th>
                <th scope="col" className="rbac-check-cell">
                  Write
                </th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id}>
                  <td>
                    <UserCell user={u} />
                  </td>
                  <td>
                    <span className="cmp-role-badge">{u.user_type}</span>
                  </td>
                  <ReadWriteCells
                    label={u.name}
                    value={workflowDraft[u.id]}
                    disabled={savingWorkflow}
                    onChange={(next) => setWorkflowDraft((prev) => ({ ...prev, [u.id]: next }))}
                  />
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="rbac-footer">
          <button
            type="button"
            className="udi-btn udi-btn-ghost"
            disabled={!workflowDirty || savingWorkflow}
            onClick={() => setWorkflowDraft(data.workflow)}
          >
            Reset
          </button>
          <button
            type="button"
            className="udi-btn udi-btn-primary"
            disabled={!workflowDirty || savingWorkflow}
            onClick={() => void onSaveWorkflow()}
          >
            {savingWorkflow ? 'Saving…' : 'Save Changes'}
          </button>
        </div>
      </>
    )
  }

  function renderAi() {
    if (!data) return null
    if (clientAdmins.length === 0) {
      return (
        <div className="cmp-state">
          <p className="cmp-state-title">No Client Admins</p>
          <p className="cmp-state-text">Only Client Admins can be given access to Add AI.</p>
        </div>
      )
    }
    return (
      <>
        <div className="cmp-table-wrap">
          <table className="cmp-table">
            <thead>
              <tr>
                <th scope="col">Name</th>
                <th scope="col">Role</th>
                <th scope="col" className="rbac-check-cell">
                  Access
                </th>
              </tr>
            </thead>
            <tbody>
              {clientAdmins.map((u) => (
                <tr key={u.id}>
                  <td>
                    <UserCell user={u} />
                  </td>
                  <td>
                    <span className="cmp-role-badge">{u.user_type}</span>
                  </td>
                  <td className="rbac-check-cell">
                    <input
                      type="checkbox"
                      className="rbac-checkbox"
                      aria-label={`Add AI access for ${u.name}`}
                      checked={Boolean(aiDraft[u.id])}
                      disabled={savingAi}
                      onChange={(event) =>
                        setAiDraft((prev) => ({ ...prev, [u.id]: event.target.checked }))
                      }
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="rbac-footer">
          <button
            type="button"
            className="udi-btn udi-btn-ghost"
            disabled={!aiDirty || savingAi}
            onClick={() => setAiDraft(data.ai || {})}
          >
            Reset
          </button>
          <button
            type="button"
            className="udi-btn udi-btn-primary"
            disabled={!aiDirty || savingAi}
            onClick={() => void onSaveAi()}
          >
            {savingAi ? 'Saving…' : 'Save Changes'}
          </button>
        </div>
      </>
    )
  }

  const assignTitle =
    assignTarget?.kind === 'tool'
      ? assignTarget.tool.name
      : assignTarget?.kind === 'project'
        ? assignTarget.project.name
        : ''

  return (
    <div className="members-page rbac-page">
      <div className="rbac-tabs" role="tablist" aria-label="Access categories">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            className={`rbac-tab${tab === t.id ? ' active' : ''}`}
            onClick={() => setTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>

      {notice ? (
        <div className="cmp-alert success" role="status">
          <div className="cmp-alert-body">
            <span>{notice}</span>
          </div>
        </div>
      ) : null}

      {error ? (
        <div className="cmp-alert error" role="alert">
          <div className="cmp-alert-body">
            <span>{error}</span>
          </div>
        </div>
      ) : null}

      <section className="members-card cmp-card cmp-list-card">
        <div className="cmp-list-head">
          <div className="cmp-list-title">
            <h2>{TAB_TITLES[tab]}</h2>
          </div>
        </div>
        <p className="rbac-hint">{TAB_HINTS[tab]}</p>

        {loading && !data
          ? renderSkeleton()
          : tab === 'tools'
            ? renderTools()
            : tab === 'projects'
              ? renderProjects()
              : tab === 'workflow'
                ? renderWorkflow()
                : renderAi()}
      </section>

      {assignTarget ? (
        <div
          className="cmp-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={`Assign access to ${assignTitle}`}
          onClick={(event) => {
            if (event.target === event.currentTarget && !savingAssign) setAssignTarget(null)
          }}
        >
          <div className="cmp-modal rbac-assign-modal">
            <section className="members-card cmp-card">
              <div className="cmp-card-head cmp-card-head-row">
                <h2>Assign: {assignTitle}</h2>
                <button
                  type="button"
                  className="cmp-icon-btn"
                  onClick={() => !savingAssign && setAssignTarget(null)}
                  aria-label="Close modal"
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
                    <path d="M6 6l12 12M18 6 6 18" strokeLinecap="round" />
                  </svg>
                </button>
              </div>

              {assignError ? (
                <div className="cmp-alert error" role="alert">
                  <div className="cmp-alert-body">
                    <span>{assignError}</span>
                  </div>
                </div>
              ) : null}

              {users.length === 0 ? (
                renderNoUsers()
              ) : (
                <div className="cmp-table-wrap rbac-assign-table">
                  <table className="cmp-table">
                    <thead>
                      <tr>
                        <th scope="col">Name</th>
                        <th scope="col">Role</th>
                        {assignTarget.kind === 'tool' ? (
                          <th scope="col" className="rbac-check-cell">
                            Access
                          </th>
                        ) : (
                          <>
                            <th scope="col" className="rbac-check-cell">
                              Read
                            </th>
                            <th scope="col" className="rbac-check-cell">
                              Write
                            </th>
                          </>
                        )}
                      </tr>
                    </thead>
                    <tbody>
                      {users.map((u) => (
                        <tr key={u.id}>
                          <td>
                            <UserCell user={u} />
                          </td>
                          <td>
                            <span className="cmp-role-badge">{u.user_type}</span>
                          </td>
                          {assignTarget.kind === 'tool' ? (
                            <td className="rbac-check-cell">
                              <input
                                type="checkbox"
                                className="rbac-checkbox"
                                aria-label={`Access for ${u.name}`}
                                checked={Boolean(toolDraft[u.id])}
                                disabled={savingAssign}
                                onChange={(event) =>
                                  setToolDraft((prev) => ({ ...prev, [u.id]: event.target.checked }))
                                }
                              />
                            </td>
                          ) : (
                            <ReadWriteCells
                              label={u.name}
                              value={rwDraft[u.id]}
                              disabled={savingAssign}
                              onChange={(next) => setRwDraft((prev) => ({ ...prev, [u.id]: next }))}
                            />
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              <div className="rbac-footer">
                <button
                  type="button"
                  className="udi-btn udi-btn-ghost"
                  disabled={savingAssign}
                  onClick={() => setAssignTarget(null)}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="udi-btn udi-btn-primary"
                  disabled={savingAssign || users.length === 0}
                  onClick={() => void onSaveAssign()}
                >
                  {savingAssign ? 'Saving…' : 'Save Access'}
                </button>
              </div>
            </section>
          </div>
        </div>
      ) : null}
    </div>
  )
}
