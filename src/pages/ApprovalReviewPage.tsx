import { useCallback, useEffect, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import { decideApproval, getApproval, type ApprovalItem } from '../api/approvals'
import { downloadFile, fetchFilePreviewBlob } from '../api/dms'

type LocationState = { item?: ApprovalItem } | null
type PreviewKind = 'pdf' | 'html' | 'image' | 'text' | 'unsupported'

export default function ApprovalReviewPage() {
  const { approvalId = '' } = useParams()
  const navigate = useNavigate()
  const location = useLocation()
  const state = (location.state as LocationState) || null

  const [approval, setApproval] = useState<ApprovalItem | null>(state?.item ?? null)
  const [loading, setLoading] = useState(!state?.item)
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState<'approve' | 'reject' | null>(null)
  const [draftValues, setDraftValues] = useState<Record<string, string>>({})

  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [previewText, setPreviewText] = useState<string | null>(null)
  const [previewKind, setPreviewKind] = useState<PreviewKind>('unsupported')
  const [previewLoading, setPreviewLoading] = useState(true)
  const [previewError, setPreviewError] = useState('')

  const loadApproval = useCallback(async () => {
    if (!approvalId) return
    try {
      const item = await getApproval(approvalId)
      setApproval(item)
      setError('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load approval.')
    } finally {
      setLoading(false)
    }
  }, [approvalId])

  useEffect(() => {
    void loadApproval()
  }, [loadApproval])

  useEffect(() => {
    if (!approval) return
    let active = true
    let objectUrl: string | null = null

    setPreviewLoading(true)
    setPreviewError('')
    setPreviewUrl(null)
    setPreviewText(null)

    fetchFilePreviewBlob(approval.file_id, approval.file_version)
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
  }, [approval?.file_id, approval?.file_version])

  const fields = approval?.fields || []
  const isFileOnly = approval?.approval_type === 'folder_upload'

  useEffect(() => {
    const next: Record<string, string> = {}
    for (const f of fields) {
      next[f.name] = f.value || ''
    }
    setDraftValues(next)
  }, [approval?.id, approval?.updated_at])

  async function onDecision(decision: 'approve' | 'reject') {
    if (!approval || submitting || !approval.can_act) return
    setSubmitting(decision)
    setError('')
    try {
      const editedFields =
        !isFileOnly && decision === 'approve'
          ? fields.map((f) => ({
              name: f.name,
              value: draftValues[f.name] ?? f.value ?? '',
            }))
          : undefined
      const updated = await decideApproval(approval.id, decision, '', editedFields)
      setApproval(updated)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit decision.')
    } finally {
      setSubmitting(null)
    }
  }

  const viewerContent = previewLoading ? (
    <div className="dms-ai-viewer-state">Loading document preview…</div>
  ) : previewError ? (
    <div className="dms-ai-viewer-state error">{previewError}</div>
  ) : previewKind === 'pdf' && previewUrl ? (
    <iframe
      src={previewUrl}
      title={approval?.file_name || 'Document preview'}
      className="dms-ai-viewer-frame"
    />
  ) : previewKind === 'html' && previewUrl ? (
    <iframe
      src={previewUrl}
      title={approval?.file_name || 'Document preview'}
      className="dms-ai-viewer-frame"
    />
  ) : previewKind === 'image' && previewUrl ? (
    <div className="dms-ai-viewer-img-wrap">
      <img src={previewUrl} alt={approval?.file_name || 'Document preview'} />
    </div>
  ) : previewKind === 'text' ? (
    <pre className="dms-ai-viewer-text">{previewText}</pre>
  ) : (
    <div className="dms-ai-viewer-state">
      <p>Preview is not available for this file type.</p>
      {approval ? (
        <button
          type="button"
          className="udi-btn udi-btn-primary"
          onClick={() =>
            void downloadFile(approval.file_id, approval.file_name, approval.file_version)
          }
        >
          Download File
        </button>
      ) : null}
    </div>
  )

  if (isFileOnly) {
    return (
      <div className="dms-ai-page" style={{ flexDirection: 'column' }}>
        <div className="wf-viewer-bar">
          <div className="wf-viewer-bar-left">
            <button
              type="button"
              className="dms-ai-back-btn"
              onClick={() => navigate('/workspace/my-approvals')}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
                <path d="M15 18l-6-6 6-6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              Back
            </button>
            <div className="wf-viewer-meta">
              <strong title={approval.file_name}>{approval.file_name}</strong>
              <span>
                {approval.project_name}
                {approval.folder_name ? ` / ${approval.folder_name}` : ''}
                {approval.submitted_by_name ? ` · Uploaded by ${approval.submitted_by_name}` : ''}
              </span>
            </div>
          </div>

          <div className="wf-viewer-bar-right">
            {approval.can_act ? (
              <>
                <button
                  type="button"
                  className="udi-btn confirm-ok danger"
                  disabled={Boolean(submitting)}
                  onClick={() => void onDecision('reject')}
                >
                  {submitting === 'reject' ? 'Rejecting…' : 'Reject'}
                </button>
                <button
                  type="button"
                  className="udi-btn udi-btn-primary"
                  disabled={Boolean(submitting)}
                  onClick={() => void onDecision('approve')}
                >
                  {submitting === 'approve' ? 'Approving…' : 'Approve'}
                </button>
              </>
            ) : approval.status === 'approved' ? (
              <span className="dms-ai-pill saved">Approved</span>
            ) : approval.status === 'rejected' ? (
              <span className="dms-ai-pill failed">Rejected</span>
            ) : (
              <span className="dms-ai-pill processing">Waiting for Level {approval.current_level}</span>
            )}
          </div>
        </div>

        {error ? (
          <div className="cmp-alert error" role="alert" style={{ margin: '0.75rem 1rem 0' }}>
            {error}
          </div>
        ) : null}

        <section className="dms-ai-viewer">{viewerContent}</section>
      </div>
    )
  }

  return (
    <div className="dms-ai-page">
      <aside className="dms-ai-sidebar">
        <div className="dms-ai-sidebar-head">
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

          <div className="dms-ai-file-meta">
            <h1 className="dms-ai-file-title" title={approval?.file_name || ''}>
              {approval?.file_name || (loading ? 'Loading…' : 'Approval Review')}
            </h1>
            <div className="dms-ai-file-sub">
              {approval?.workflow_name ? <span>{approval.workflow_name}</span> : null}
              {approval?.folder_name ? <span>{approval.folder_name}</span> : null}
              {approval?.my_level ? (
                <span className="dms-ai-ver-pill">Level {approval.my_level}</span>
              ) : null}
            </div>
          </div>
        </div>

        <div className="dms-ai-sidebar-body">
          {error ? (
            <div className="cmp-alert error" role="alert">
              {error}
            </div>
          ) : null}

          {approval?.status === 'approved' ? (
            <div className="cmp-alert success">This document has been validated and saved.</div>
          ) : approval?.status === 'rejected' ? (
            <div className="cmp-alert error">This request was rejected.</div>
          ) : approval && !approval.can_act ? (
            <div className="dms-ai-status-box">
              Waiting for Level {approval.current_level} validator.
            </div>
          ) : null}

          {!loading && fields.length === 0 ? (
            <p className="dms-ai-empty">No extracted fields available.</p>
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
                    {approval?.can_act ? (
                      <input
                        type="text"
                        className="dms-ai-field-input"
                        value={currentValue}
                        placeholder="Not found"
                        disabled={Boolean(submitting)}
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

        {approval?.can_act ? (
          <div className="dms-ai-sidebar-foot">
            <button
              type="button"
              className="udi-btn udi-btn-primary dms-ai-save-btn"
              disabled={Boolean(submitting)}
              onClick={() => void onDecision('approve')}
            >
              {submitting === 'approve' ? 'Validating…' : 'Validate'}
            </button>
          </div>
        ) : null}
      </aside>

      <section className="dms-ai-viewer">{viewerContent}</section>
    </div>
  )
}
