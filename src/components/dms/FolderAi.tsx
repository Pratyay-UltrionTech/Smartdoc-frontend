import type { FormEvent } from 'react'
import { useState } from 'react'
import {
  clearFolderAiConfig,
  saveFolderAiConfig,
  type DmsAiExtraction,
  type DmsAiField,
  type DmsFile,
  type DmsFolder,
} from '../../api/dms'
import { useConfirm } from '../ConfirmDialog'

export function isExtractionRunning(extraction?: DmsAiExtraction | null): boolean {
  return extraction?.status === 'pending' || extraction?.status === 'processing'
}

function aiPillMeta(extraction: DmsAiExtraction): { label: string; tone: string } {
  if (extraction.status === 'pending') return { label: 'Processing', tone: 'pending' }
  if (extraction.status === 'processing') return { label: 'Processing', tone: 'processing' }
  if (extraction.status === 'failed') return { label: 'Failed', tone: 'failed' }
  if (extraction.saved) return { label: 'Saved', tone: 'saved' }
  if (extraction.approval_status === 'pending_approval') return { label: 'Pending', tone: 'pending' }
  if (extraction.approval_status === 'rejected') return { label: 'Rejected', tone: 'failed' }
  return { label: 'Extracted', tone: 'completed' }
}

export function AiStatusPill({
  extraction,
  onClick,
}: {
  extraction?: DmsAiExtraction | null
  onClick: () => void
}) {
  if (!extraction) return <span className="dms-ai-muted">—</span>
  const { label, tone } = aiPillMeta(extraction)
  return (
    <button
      type="button"
      className={`dms-ai-pill ${tone}`}
      onClick={onClick}
      title={extraction.status === 'failed' ? extraction.error : undefined}
    >
      {isExtractionRunning(extraction) ? <span className="dms-ai-dot" aria-hidden /> : null}
      {label}
    </button>
  )
}

function SparkIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden>
      <path
        d="M12 3.5 13.9 9l5.6 1.9-5.6 1.9L12 18.5l-1.9-5.7L4.5 10.9 10.1 9 12 3.5Z"
        strokeLinejoin="round"
      />
      <path d="M18.5 15.5v4M16.5 17.5h4" strokeLinecap="round" />
    </svg>
  )
}

export function FolderAiButton({
  folder,
  canConfigure,
  onClick,
}: {
  folder: DmsFolder
  canConfigure: boolean
  onClick: () => void
}) {
  const enabled = Boolean(folder.ai_config)
  if (!canConfigure) {
    return enabled ? (
      <span className="dms-folder-ai-badge" title="AI extraction is enabled for this folder">
        <SparkIcon />
        <span>AI Enabled</span>
      </span>
    ) : null
  }
  return (
    <button
      type="button"
      className={`dms-folder-ai${enabled ? ' enabled' : ''}`}
      title={enabled ? `Edit AI for ${folder.name}` : `Add AI to ${folder.name}`}
      aria-label={enabled ? `Edit AI for ${folder.name}` : `Add AI to ${folder.name}`}
      onClick={onClick}
    >
      <SparkIcon />
      <span>{enabled ? 'AI Enabled' : 'Add AI'}</span>
    </button>
  )
}

type FieldRow = DmsAiField & { key: number }

let rowKey = 0
function toRows(fields: DmsAiField[]): FieldRow[] {
  const rows = fields.map((f) => ({ ...f, key: ++rowKey }))
  return rows.length ? rows : [{ name: '', hint: '', key: ++rowKey }]
}

export function FolderAiConfigModal({
  projectId,
  folder,
  onClose,
  onSaved,
}: {
  projectId: string
  folder: DmsFolder
  onClose: () => void
  onSaved: (folder: DmsFolder, queued: number) => void
}) {
  const confirm = useConfirm()
  const existing = folder.ai_config
  const [description, setDescription] = useState(existing?.description || '')
  const [rows, setRows] = useState<FieldRow[]>(() => toRows(existing?.fields || []))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const filledFields = rows.filter((r) => r.name.trim())
  const canSave = Boolean(description.trim()) && filledFields.length > 0 && !saving

  function updateRow(key: number, patch: Partial<DmsAiField>) {
    setRows((prev) => prev.map((r) => (r.key === key ? { ...r, ...patch } : r)))
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    if (!canSave) return
    setSaving(true)
    setError('')
    try {
      const result = await saveFolderAiConfig(projectId, folder.id, {
        description: description.trim(),
        fields: filledFields.map((r) => ({ name: r.name.trim(), hint: r.hint.trim() })),
        reprocess_existing: true,
      })
      onSaved(result.folder, result.queued)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save AI settings.')
    } finally {
      setSaving(false)
    }
  }

  async function onRemove() {
    const ok = await confirm({
      title: 'Remove AI extraction?',
      message: (
        <>
          AI will be turned off for <strong>{folder.name}</strong>. Existing extracted data is kept.
        </>
      ),
      confirmLabel: 'Remove AI',
      tone: 'warning',
    })
    if (!ok) return
    setSaving(true)
    setError('')
    try {
      onSaved(await clearFolderAiConfig(projectId, folder.id), 0)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to remove AI settings.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div
      className="cmp-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={`AI settings for ${folder.name}`}
      onClick={(event) => {
        if (event.target === event.currentTarget && !saving) onClose()
      }}
    >
      <div className="cmp-modal dms-ai-modal">
        <section className="members-card cmp-card">
          <div className="cmp-card-head cmp-card-head-row">
            <h2>{existing ? 'Edit AI' : 'Add AI'}: {folder.name}</h2>
            <button
              type="button"
              className="cmp-icon-btn"
              onClick={() => !saving && onClose()}
              aria-label="Close modal"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
                <path d="M6 6l12 12M18 6 6 18" strokeLinecap="round" />
              </svg>
            </button>
          </div>

          {error ? (
            <div className="cmp-alert error" role="alert">
              <div className="cmp-alert-body">
                <span>{error}</span>
              </div>
            </div>
          ) : null}

          <form className="cmp-form" onSubmit={(event) => void onSubmit(event)}>
            <div className="cmp-field">
              <label className="cmp-label" htmlFor="dms-ai-description">
                Document description *
              </label>
              <textarea
                id="dms-ai-description"
                className="cmp-input dms-ai-textarea"
                placeholder="e.g. These are health insurance claim forms submitted by policyholders."
                value={description}
                maxLength={1000}
                onChange={(event) => setDescription(event.target.value)}
                disabled={saving}
              />
            </div>

            <div className="cmp-field">
              <span className="cmp-label">Fields to extract *</span>
              <div className="dms-ai-fields">
                {rows.map((row, index) => (
                  <div key={row.key} className="dms-ai-field-row">
                    <input
                      className="cmp-input"
                      placeholder={index === 0 ? 'Field name, e.g. Claim Number' : 'Field name'}
                      value={row.name}
                      maxLength={80}
                      onChange={(event) => updateRow(row.key, { name: event.target.value })}
                      disabled={saving}
                      aria-label={`Field ${index + 1} name`}
                    />
                    <input
                      className="cmp-input"
                      placeholder="Hint (optional), e.g. starts with CLM"
                      value={row.hint}
                      maxLength={200}
                      onChange={(event) => updateRow(row.key, { hint: event.target.value })}
                      disabled={saving}
                      aria-label={`Field ${index + 1} hint`}
                    />
                    <button
                      type="button"
                      className="cmp-row-icon-btn delete"
                      title="Remove field"
                      aria-label={`Remove field ${index + 1}`}
                      disabled={saving || rows.length === 1}
                      onClick={() => setRows((prev) => prev.filter((r) => r.key !== row.key))}
                    >
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
                        <path d="M6 6l12 12M18 6 6 18" strokeLinecap="round" />
                      </svg>
                    </button>
                  </div>
                ))}
              </div>
              <button
                type="button"
                className="udi-btn udi-btn-ghost dms-ai-add-field"
                disabled={saving || rows.length >= 40}
                onClick={() => setRows((prev) => [...prev, { name: '', hint: '', key: ++rowKey }])}
              >
                + Add field
              </button>
            </div>

            <div className="rbac-footer">
              {existing ? (
                <button
                  type="button"
                  className="udi-btn udi-btn-ghost dms-ai-remove"
                  disabled={saving}
                  onClick={() => void onRemove()}
                >
                  Remove AI
                </button>
              ) : null}
              <button type="submit" className="udi-btn udi-btn-primary" disabled={!canSave}>
                {saving ? 'Saving…' : existing ? 'Save Changes' : 'Enable AI'}
              </button>
            </div>
          </form>
        </section>
      </div>
    </div>
  )
}

export function AiDataModal({
  file,
  canRerun,
  rerunning,
  onRerun,
  onClose,
}: {
  file: DmsFile
  canRerun: boolean
  rerunning: boolean
  onRerun: () => void
  onClose: () => void
}) {
  const extraction = file.ai_extraction
  const running = isExtractionRunning(extraction)
  const stale = extraction && extraction.version && extraction.version !== file.version

  return (
    <div
      className="cmp-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={`AI data for ${file.name}`}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div className="cmp-modal dms-ai-modal">
        <section className="members-card cmp-card">
          <div className="cmp-card-head cmp-card-head-row">
            <h2 className="dms-view-title" title={file.name}>
              AI Data: {file.name}
            </h2>
            <button type="button" className="cmp-icon-btn" onClick={onClose} aria-label="Close modal">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
                <path d="M6 6l12 12M18 6 6 18" strokeLinecap="round" />
              </svg>
            </button>
          </div>

          {extraction?.version ? (
            <p className="rbac-hint">
              Extracted from v{extraction.version}
              {stale ? ` (current version is v${file.version})` : ''}
            </p>
          ) : null}

          {running ? (
            <div className="dms-view-status">
              <span className="cmp-spinner" aria-hidden />
              <span>AI is reading this document. This usually takes under a minute.</span>
            </div>
          ) : extraction?.status === 'failed' ? (
            <div className="cmp-alert error" role="alert">
              <div className="cmp-alert-body">
                <span>{extraction.error || 'AI extraction failed.'}</span>
              </div>
            </div>
          ) : extraction?.status === 'completed' ? (
            <div className="cmp-table-wrap">
              <table className="cmp-table">
                <thead>
                  <tr>
                    <th scope="col">Field</th>
                    <th scope="col">Value</th>
                    <th scope="col">Confidence</th>
                  </tr>
                </thead>
                <tbody>
                  {extraction.fields.map((field) => (
                    <tr key={field.name}>
                      <td className="cmp-name-cell">{field.name}</td>
                      <td title={field.evidence || undefined}>
                        {field.value || <span className="dms-ai-muted">Not found</span>}
                      </td>
                      <td>{field.value ? `${Math.round(field.confidence)}%` : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="rbac-hint">No AI data for this file yet.</p>
          )}

          {canRerun ? (
            <div className="rbac-footer">
              <button
                type="button"
                className="udi-btn udi-btn-primary"
                disabled={running || rerunning}
                onClick={onRerun}
              >
                {rerunning ? 'Starting…' : 'Re-run Extraction'}
              </button>
            </div>
          ) : null}
        </section>
      </div>
    </div>
  )
}
