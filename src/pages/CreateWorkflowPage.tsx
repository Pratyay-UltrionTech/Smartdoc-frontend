import type { FormEvent } from 'react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import { listFolders, listProjects, type DmsFolder, type DmsProject } from '../api/dms'
import {
  createWorkflow,
  listProjectApprovers,
  listWorkflows,
  updateWorkflow,
  type Workflow,
  type WorkflowApprover,
  type WorkflowType,
} from '../api/workflows'
import { useAuth } from '../auth/AuthContext'

type LevelDraft = { key: number; approver_id: string }
type LocationState = { workflow?: Workflow } | null
let nextKey = 1

function makeLevel(approverId = ''): LevelDraft {
  return { key: nextKey++, approver_id: approverId }
}

function buildFolderLabel(folder: DmsFolder, byId: Map<string, DmsFolder>): string {
  const parts: string[] = []
  let current: DmsFolder | undefined = folder
  const seen = new Set<string>()
  while (current && !seen.has(current.id)) {
    seen.add(current.id)
    parts.unshift(current.name)
    current = current.parent_id ? byId.get(current.parent_id) : undefined
  }
  return parts.join(' / ')
}

function accessLabel(approver: WorkflowApprover): string {
  if (approver.read && approver.write) return 'Read & Write'
  if (approver.write) return 'Write'
  return 'Read'
}

export default function CreateWorkflowPage() {
  const { workflowId } = useParams<{ workflowId?: string }>()
  const isExisting = Boolean(workflowId)
  const { workflowAccess } = useAuth()
  const canEdit = !isExisting || workflowAccess.write
  const isReadOnly = isExisting && !workflowAccess.write

  const navigate = useNavigate()
  const location = useLocation()
  const state = (location.state as LocationState) || null

  const [viewedWorkflow, setViewedWorkflow] = useState<Workflow | null>(state?.workflow ?? null)
  const [loadingView, setLoadingView] = useState(isExisting && !state?.workflow)

  const [name, setName] = useState(state?.workflow?.name ?? '')
  const [workflowType, setWorkflowType] = useState<WorkflowType>(
    state?.workflow?.workflow_type ?? 'ai_extraction',
  )
  const [projects, setProjects] = useState<DmsProject[]>([])
  const [loadingProjects, setLoadingProjects] = useState(canEdit)
  const [projectId, setProjectId] = useState(state?.workflow?.project_id ?? '')

  const [folders, setFolders] = useState<DmsFolder[]>([])
  const [loadingFolders, setLoadingFolders] = useState(false)
  const [folderId, setFolderId] = useState(state?.workflow?.folder_id ?? '')

  const [approvers, setApprovers] = useState<WorkflowApprover[]>([])
  const [loadingApprovers, setLoadingApprovers] = useState(false)
  const [levels, setLevels] = useState<LevelDraft[]>(() =>
    state?.workflow?.levels?.length
      ? state.workflow.levels.map((l) => makeLevel(l.approver_id))
      : [makeLevel()],
  )

  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const initialProjectRef = useRef<string>(state?.workflow?.project_id ?? '')

  useEffect(() => {
    if (!isExisting || !workflowId) return
    if (state?.workflow && state.workflow.id === workflowId) {
      setViewedWorkflow(state.workflow)
      setLoadingView(false)
      return
    }
    setLoadingView(true)
    listWorkflows()
      .then((items) => {
        const found = items.find((w) => w.id === workflowId) || null
        if (!found) {
          setError('Workflow not found.')
        } else {
          setViewedWorkflow(found)
          initialProjectRef.current = found.project_id
          setName(found.name)
          setWorkflowType(found.workflow_type || 'ai_extraction')
          setProjectId(found.project_id)
          setFolderId(found.folder_id)
          setLevels(
            found.levels?.length ? found.levels.map((l) => makeLevel(l.approver_id)) : [makeLevel()],
          )
        }
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load workflow.'))
      .finally(() => setLoadingView(false))
  }, [isExisting, workflowId, state?.workflow])

  useEffect(() => {
    if (isReadOnly) return
    setLoadingProjects(true)
    listProjects()
      .then(setProjects)
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load projects.'))
      .finally(() => setLoadingProjects(false))
  }, [isReadOnly])

  useEffect(() => {
    if (isReadOnly) return
    const isInitialLoad = Boolean(isExisting && projectId && projectId === initialProjectRef.current)
    if (!isInitialLoad) {
      setFolderId('')
      setLevels([makeLevel()])
    }
    setFolders([])
    setApprovers([])
    if (!projectId) return

    let active = true
    setLoadingFolders(true)
    setLoadingApprovers(true)
    setError('')

    Promise.all([listFolders(projectId), listProjectApprovers(projectId)])
      .then(([folderList, approverList]) => {
        if (!active) return
        setFolders(folderList)
        setApprovers(approverList)
      })
      .catch((err) => {
        if (!active) return
        setError(err instanceof Error ? err.message : 'Unable to load project details.')
      })
      .finally(() => {
        if (!active) return
        setLoadingFolders(false)
        setLoadingApprovers(false)
      })

    return () => {
      active = false
    }
  }, [isReadOnly, isExisting, projectId])

  const folderOptions = useMemo(() => {
    const byId = new Map(folders.map((f) => [f.id, f]))
    const list =
      workflowType === 'ai_extraction' ? folders.filter((f) => Boolean(f.ai_config)) : folders
    return list.map((f) => ({
      id: f.id,
      label: buildFolderLabel(f, byId),
    }))
  }, [folders, workflowType])

  const canConfigure = isReadOnly ? Boolean(viewedWorkflow) : Boolean(projectId && folderId)
  const canSubmit =
    canEdit &&
    Boolean(name.trim()) &&
    canConfigure &&
    levels.length > 0 &&
    levels.every((lvl) => Boolean(lvl.approver_id)) &&
    !saving

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    if (!canSubmit) return
    setSaving(true)
    setError('')
    try {
      const payload = {
        name: name.trim(),
        workflow_type: workflowType,
        project_id: projectId,
        folder_id: folderId,
        levels: levels.map((lvl, idx) => ({
          name: `Level ${idx + 1}`,
          approver_id: lvl.approver_id,
        })),
      }
      if (isExisting && workflowId) {
        await updateWorkflow(workflowId, payload)
      } else {
        await createWorkflow(payload)
      }
      navigate('/workspace/workflow')
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : isExisting
            ? 'Unable to update workflow.'
            : 'Unable to create workflow.',
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="members-page wf-create-page">
      <div>
        <button
          type="button"
          className="dms-ai-back-btn"
          onClick={() => navigate('/workspace/workflow')}
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
            <path d="M15 18l-6-6 6-6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          Back to Workflows
        </button>
      </div>

      {error ? (
        <div className="cmp-alert error" role="alert">
          {error}
        </div>
      ) : null}

      {isExisting && loadingView ? (
        <section className="members-card cmp-card">
          <p className="wf-step-sub">Loading workflow…</p>
        </section>
      ) : (
        <form className="wf-create-form" autoComplete="off" onSubmit={(e) => void onSubmit(e)}>
          <section className="members-card cmp-card wf-step-card">
            <div className="wf-step-head">
              <span className="wf-step-num">1</span>
              <div>
                <h2>Workflow Details</h2>
                <p className="wf-step-sub">
                  {isReadOnly
                    ? 'Workflow name, project, and AI-enabled folder.'
                    : 'Name the workflow and choose where it applies.'}
                </p>
              </div>
            </div>

            <div className="cmp-user-form-grid">
              <div className="cmp-field">
                <label className="cmp-label" htmlFor="wf-name">
                  Workflow Name {isReadOnly ? '' : '*'}
                </label>
                <input
                  id="wf-name"
                  type="text"
                  className="cmp-input"
                  value={isReadOnly ? viewedWorkflow?.name || '' : name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Tax Document Approval"
                  required={!isReadOnly}
                  disabled={isReadOnly || saving}
                />
              </div>

              <div className="cmp-field">
                <label className="cmp-label" htmlFor="wf-type">
                  Workflow Type {isReadOnly ? '' : '*'}
                </label>
                {isReadOnly ? (
                  <input
                    id="wf-type"
                    type="text"
                    className="cmp-input"
                    value={
                      viewedWorkflow?.workflow_type === 'folder_upload'
                        ? 'Folder Upload'
                        : 'AI Extracted Data'
                    }
                    disabled
                  />
                ) : (
                  <select
                    id="wf-type"
                    className="cmp-input"
                    value={workflowType}
                    onChange={(e) => {
                      const next = e.target.value as WorkflowType
                      setWorkflowType(next)
                      if (next === 'ai_extraction') {
                        const selected = folders.find((f) => f.id === folderId)
                        if (selected && !selected.ai_config) setFolderId('')
                      }
                    }}
                    disabled={saving}
                    required
                  >
                    <option value="ai_extraction">AI Extracted Data</option>
                    <option value="folder_upload">Folder Upload</option>
                  </select>
                )}
              </div>

              <div className="cmp-field">
                <label className="cmp-label" htmlFor="wf-project">
                  Project {isReadOnly ? '' : '*'}
                </label>
                {isReadOnly ? (
                  <input
                    id="wf-project"
                    type="text"
                    className="cmp-input"
                    value={viewedWorkflow?.project_name || '—'}
                    disabled
                  />
                ) : (
                  <select
                    id="wf-project"
                    className="cmp-input"
                    value={projectId}
                    onChange={(e) => {
                      initialProjectRef.current = ''
                      setProjectId(e.target.value)
                    }}
                    disabled={saving || loadingProjects}
                    required
                  >
                    <option value="">
                      {loadingProjects ? 'Loading projects...' : 'Select a project'}
                    </option>
                    {projects.map((proj) => (
                      <option key={proj.id} value={proj.id}>
                        {proj.name}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div className="cmp-field">
                <label className="cmp-label" htmlFor="wf-folder">
                  Folder {isReadOnly ? '' : '*'}
                </label>
                {isReadOnly ? (
                  <input
                    id="wf-folder"
                    type="text"
                    className="cmp-input"
                    value={viewedWorkflow?.folder_name || '—'}
                    disabled
                  />
                ) : (
                  <>
                    <select
                      id="wf-folder"
                      className="cmp-input"
                      value={folderId}
                      onChange={(e) => setFolderId(e.target.value)}
                      disabled={saving || !projectId || loadingFolders}
                      required
                    >
                      <option value="">
                        {!projectId
                          ? 'Select a project first'
                          : loadingFolders
                            ? 'Loading folders...'
                            : folderOptions.length === 0
                              ? workflowType === 'ai_extraction'
                                ? 'No AI-enabled folders in this project'
                                : 'No folders in this project'
                              : 'Select a folder'}
                      </option>
                      {folderOptions.map((opt) => (
                        <option key={opt.id} value={opt.id}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                    <span className="wf-field-hint">
                      {workflowType === 'ai_extraction'
                        ? 'Only folders with AI enabled are listed.'
                        : 'Files uploaded to this folder will require approval before appearing in the folder.'}
                    </span>
                  </>
                )}
              </div>
            </div>
          </section>

          <section className={`members-card cmp-card wf-step-card${canConfigure ? '' : ' locked'}`}>
            <div className="wf-step-head">
              <span className="wf-step-num">2</span>
              <div>
                <h2>Approval Levels</h2>
                <p className="wf-step-sub">
                  {isReadOnly
                    ? 'Documents are approved in order by the assigned approvers below.'
                    : 'Documents are approved in order. Approvers are users with Read or Write access to the selected project.'}
                </p>
              </div>
            </div>

            {isReadOnly ? (
              <div className="wf-levels">
                {(viewedWorkflow?.levels || []).map((lvl) => (
                  <div key={lvl.level} className="wf-level-row">
                    <span className="wf-level-badge">Level {lvl.level}</span>
                    <input
                      type="text"
                      className="cmp-input"
                      value={lvl.approver_name || lvl.approver || '—'}
                      disabled
                    />
                  </div>
                ))}
              </div>
            ) : !canConfigure ? (
              <div className="wf-locked-state">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
                  <rect x="5" y="11" width="14" height="9" rx="2" />
                  <path d="M8 11V8a4 4 0 0 1 8 0v3" strokeLinecap="round" />
                </svg>
                Select a project and folder above to configure approval levels.
              </div>
            ) : loadingApprovers ? (
              <p className="wf-step-sub">Loading eligible approvers…</p>
            ) : approvers.length === 0 ? (
              <div className="cmp-alert error" role="alert">
                No users currently have Read or Write access to this project. Grant access in RBAC
                first.
              </div>
            ) : (
              <div className="wf-levels">
                {levels.map((lvl, idx) => (
                  <div key={lvl.key} className="wf-level-row">
                    <span className="wf-level-badge">Level {idx + 1}</span>
                    <select
                      className="cmp-input"
                      aria-label={`Approver for Level ${idx + 1}`}
                      value={lvl.approver_id}
                      onChange={(e) =>
                        setLevels((prev) =>
                          prev.map((item) =>
                            item.key === lvl.key
                              ? { ...item, approver_id: e.target.value }
                              : item,
                          ),
                        )
                      }
                      disabled={saving}
                      required
                    >
                      <option value="">Select approver</option>
                      {approvers.map((user) => (
                        <option key={user.id} value={user.id}>
                          {user.name} ({accessLabel(user)})
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      className="cmp-icon-btn"
                      title="Remove level"
                      aria-label={`Remove Level ${idx + 1}`}
                      disabled={saving || levels.length <= 1}
                      onClick={() =>
                        setLevels((prev) => prev.filter((item) => item.key !== lvl.key))
                      }
                    >
                      <svg
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        aria-hidden
                      >
                        <path d="M6 6l12 12M18 6 6 18" strokeLinecap="round" />
                      </svg>
                    </button>
                  </div>
                ))}

                <button
                  type="button"
                  className="udi-btn udi-btn-ghost wf-add-level"
                  disabled={saving}
                  onClick={() => setLevels((prev) => [...prev, makeLevel()])}
                >
                  + Add Level
                </button>
              </div>
            )}
          </section>

          {canEdit ? (
            <div className="wf-create-footer">
              <button
                type="button"
                className="udi-btn udi-btn-ghost"
                disabled={saving}
                onClick={() => navigate('/workspace/workflow')}
              >
                Cancel
              </button>
              <button type="submit" className="udi-btn udi-btn-primary" disabled={!canSubmit}>
                {saving
                  ? isExisting
                    ? 'Saving…'
                    : 'Creating…'
                  : isExisting
                    ? 'Save Changes'
                    : 'Create Workflow'}
              </button>
            </div>
          ) : null}
        </form>
      )}
    </div>
  )
}
