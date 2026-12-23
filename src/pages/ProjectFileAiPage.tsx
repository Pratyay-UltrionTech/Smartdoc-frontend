import { useCallback, useEffect, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import {
  downloadFile,
  fetchFilePreviewBlob,
  listFiles,
  listProjects,
  runFileExtraction,
  saveFileExtraction,
  type DmsFile,
} from '../api/dms'
import { isExtractionRunning } from '../components/dms/FolderAi'

type LocationState = {
  file?: DmsFile
  projectName?: string
  folderName?: string
  canWrite?: boolean
} | null

type PreviewKind = 'pdf' | 'html' | 'image' | 'text' | 'unsupported'

export default function ProjectFileAiPage() {
  const { projectId = '', fileId = '' } = useParams()
  const navigate = useNavigate()
  const location = useLocation()
  const state = (location.state as LocationState) || null

  const [file, setFile] = useState<DmsFile | null>(state?.file ?? null)
  const [projectName, setProjectName] = useState(state?.projectName ?? '')
  const [canWrite, setCanWrite] = useState(state?.canWrite ?? false)
  const [loadingFile, setLoadingFile] = useState(!state?.file)
  const [fileError, setFileError] = useState('')
  const [rerunning, setRerunning] = useState(false)
  const [saving, setSaving] = useState(false)
  const [draftValues, setDraftValues] = useState<Record<string, string>>({})

  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [previewText, setPreviewText] = useState<string | null>(null)
  const [previewKind, setPreviewKind] = useState<PreviewKind>('unsupported')
  const [previewLoading, setPreviewLoading] = useState(true)
  const [previewError, setPreviewError] = useState('')

  const loadFile = useCallback(async () => {
    if (!projectId || !fileId) return
    try {
      const [filesList, projectsList] = await Promise.all([
        listFiles(projectId),
        state?.canWrite === undefined ? listProjects() : Promise.resolve(null),
      ])
      const found = filesList.find((f) => f.id === fileId) || null
      if (!found) {
        setFileError('File not found.')
      } else {
        setFile(found)
        setFileError('')
      }
      if (projectsList) {
        const proj = projectsList.find((p) => p.id === projectId)
        if (proj) {
          setProjectName(proj.name)
          setCanWrite(Boolean(proj.access?.write))
        }
      }
    } catch (err) {
      setFileError(err instanceof Error ? err.message : 'Unable to load file.')
    } finally {
      setLoadingFile(false)
    }
  }, [projectId, fileId, state?.canWrite])

  useEffect(() => {
    void loadFile()
  }, [loadFile])

  const running = isExtractionRunning(file?.ai_extraction)

  useEffect(() => {
    if (!projectId || !fileId || !running) return
    const timer = window.setInterval(() => {
      listFiles(projectId)
        .then((items) => {
          const found = items.find((f) => f.id === fileId)
          if (found) setFile(found)
        })
        .catch(() => {})
    }, 4000)
    return () => window.clearInterval(timer)
  }, [projectId, fileId, running])

  useEffect(() => {
    if (!file) return
    let active = true
    let objectUrl: string | null = null

    setPreviewLoading(true)
    setPreviewError('')
    setPreviewUrl(null)
    setPreviewText(null)

    fetchFilePreviewBlob(file.id, file.version)
      .then(async ({ blob, contentType }) => {
        if (!active) return
        const ct = (contentType || blob.type || '').toLowerCase()
        if (ct.includes('pdf')) {
          objectUrl = URL.createObjectURL(blob)
          setPreviewKind('pdf')
          setPreviewUrl(objectUrl)
        } else if (ct.includes('html')) {
          objectUrl = URL.createObjectURL(blob)
          setPreviewKind('html')
          setPreviewUrl(objectUrl)
        } else if (ct.startsWith('image/')) {
          objectUrl = URL.createObjectURL(blob)
          setPreviewKind('image')
          setPreviewUrl(objectUrl)
        } else if (ct.startsWith('text/') || ct.includes('json') || ct.includes('xml')) {
          setPreviewKind('text')
          setPreviewText(await blob.text())
        } else {
          setPreviewKind('unsupported')
        }
      })
      .catch((err) => {
        if (!active) return
        setPreviewError(err instanceof Error ? err.message : 'Unable to load preview.')
      })
      .finally(() => {
        if (active) setPreviewLoading(false)
      })

    return () => {
      active = false
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [file?.id, file?.version])

  async function onRerun() {
    if (!file || rerunning) return
    setRerunning(true)
    try {
      const updated = await runFileExtraction(file.id)
      setFile(updated)
    } catch (err) {
      setFileError(err instanceof Error ? err.message : 'Unable to re-run extraction.')
    } finally {
      setRerunning(false)
    }
  }

  const extraction = file?.ai_extraction
  const fields = extraction?.fields || []
  const isSaved = Boolean(extraction?.saved)
  const isPendingApproval = extraction?.approval_status === 'pending_approval'
  const isRejected = extraction?.approval_status === 'rejected'
  const isLocked = isSaved || isPendingApproval

  useEffect(() => {
    const next: Record<string, string> = {}
    for (const f of fields) {
      next[f.name] = f.value || ''
    }
    setDraftValues(next)
  }, [file?.id, extraction?.updated_at, extraction?.status])

  async function onSave() {
    if (!file || saving || isLocked || fields.length === 0) return
    setSaving(true)
    setFileError('')
    try {
      const payload = fields.map((f) => ({
        name: f.name,
        value: draftValues[f.name] ?? f.value ?? '',
      }))
      const updated = await saveFileExtraction(file.id, payload)
      setFile(updated)
    } catch (err) {
      setFileError(err instanceof Error ? err.message : 'Unable to save extracted data.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="dms-ai-page">
      <aside className="dms-ai-sidebar">
        <div className="dms-ai-sidebar-head">
          <button
            type="button"
            className="dms-ai-back-btn"
            onClick={() => navigate('/workspace/projects')}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
              <path d="M15 18l-6-6 6-6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            Back to Projects
          </button>

          <div className="dms-ai-file-meta">
            <h1 className="dms-ai-file-title" title={file?.name || ''}>
              {file?.name || (loadingFile ? 'Loading…' : 'Extracted Data')}
            </h1>
            <div className="dms-ai-file-sub">
              {projectName ? <span>{projectName}</span> : null}
              {file?.folder_name ? <span>{file.folder_name}</span> : null}
              {file?.version ? <span className="dms-ai-ver-pill">v{file.version}</span> : null}
            </div>
          </div>

          {canWrite && file ? (
            <button
              type="button"
              className="udi-btn udi-btn-primary dms-ai-rerun-btn"
              disabled={rerunning || running || isLocked}
              title={
                isSaved
                  ? 'Saved data cannot be re-run'
                  : isPendingApproval
                    ? 'Pending approval — cannot re-run'
                    : undefined
              }
              onClick={() => void onRerun()}
            >
              {rerunning || running ? 'Extracting…' : 'Re-run Extraction'}
            </button>
          ) : null}
        </div>

        <div className="dms-ai-sidebar-body">
          {fileError ? (
            <div className="cmp-alert error" role="alert">
              {fileError}
            </div>
          ) : null}

          {running ? (
            <div className="dms-ai-status-box">
              Extracting fields from this document… This page updates automatically.
            </div>
          ) : null}

          {isPendingApproval ? (
            <div className="dms-ai-status-box">
              Submitted for validation. Data will be saved once all validation levels complete.
            </div>
          ) : null}

          {isRejected ? (
            <div className="cmp-alert error" role="alert">
              Approval was rejected
              {extraction?.rejection_reason ? `: ${extraction.rejection_reason}` : ''}. You can
              update the values or re-run extraction and save again.
            </div>
          ) : null}

          {extraction?.status === 'failed' ? (
            <div className="cmp-alert error" role="alert">
              {extraction.error || 'Extraction failed for this file.'}
            </div>
          ) : null}

          {!loadingFile && !running && fields.length === 0 && extraction?.status !== 'failed' ? (
            <p className="dms-ai-empty">No extracted fields available for this file yet.</p>
          ) : null}

          {fields.length > 0 ? (
            <div className="dms-ai-field-list">
              {fields.map((field) => {
                const currentValue = draftValues[field.name] ?? field.value ?? ''
                const hasValue = Boolean(currentValue.trim())
                return (
                  <div key={field.name} className="dms-ai-field-item">
                    <div className="dms-ai-field-label-row">
                      <label className="dms-ai-field-label">{field.name}</label>
                      {hasValue && typeof field.confidence === 'number' && field.confidence > 0 ? (
                        <span className="dms-ai-conf-pill">{Math.round(field.confidence)}%</span>
                      ) : null}
                    </div>
                    {canWrite && !isLocked ? (
                      <input
                        type="text"
                        className="dms-ai-field-input"
                        value={currentValue}
                        placeholder="Not found"
                        disabled={saving}
                        onChange={(e) =>
                          setDraftValues((prev) => ({ ...prev, [field.name]: e.target.value }))
                        }
                      />
                    ) : (
                      <div className={`dms-ai-field-value${hasValue ? '' : ' empty'}`}>
                        {hasValue ? currentValue : 'Not found'}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          ) : null}
        </div>

        {canWrite && fields.length > 0 && !running ? (
          <div className="dms-ai-sidebar-foot">
            <button
              type="button"
              className="udi-btn udi-btn-primary dms-ai-save-btn"
              disabled={saving || isLocked}
              onClick={() => void onSave()}
            >
              {saving
                ? file?.has_workflow
                  ? 'Submitting…'
                  : 'Saving…'
                : isSaved
                  ? 'Saved'
                  : isPendingApproval
                    ? 'Pending Validation'
                    : file?.has_workflow
                      ? 'Submit for Validation'
                      : 'Save'}
            </button>
          </div>
        ) : null}
      </aside>

      <section className="dms-ai-viewer">
        {previewLoading ? (
          <div className="dms-ai-viewer-state">Loading document preview…</div>
        ) : previewError ? (
          <div className="dms-ai-viewer-state error">{previewError}</div>
        ) : previewKind === 'pdf' && previewUrl ? (
          <iframe
            src={previewUrl}
            title={file?.name || 'Document preview'}
            className="dms-ai-viewer-frame"
          />
        ) : previewKind === 'html' && previewUrl ? (
          <iframe
            src={previewUrl}
            title={file?.name || 'Document preview'}
            className="dms-ai-viewer-frame"
          />
        ) : previewKind === 'image' && previewUrl ? (
          <div className="dms-ai-viewer-img-wrap">
            <img src={previewUrl} alt={file?.name || 'Document preview'} />
          </div>
        ) : previewKind === 'text' ? (
          <pre className="dms-ai-viewer-text">{previewText}</pre>
        ) : (
          <div className="dms-ai-viewer-state">
            <p>Preview is not available for this file type.</p>
            {file ? (
              <button
                type="button"
                className="udi-btn udi-btn-primary"
                onClick={() => void downloadFile(file.id, file.name, file.version)}
              >
                Download File
              </button>
            ) : null}
          </div>
        )}
      </section>
    </div>
  )
}
