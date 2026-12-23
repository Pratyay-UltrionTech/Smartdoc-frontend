import type { ChangeEvent, DragEvent, KeyboardEvent } from 'react'
import { useEffect, useId, useRef, useState } from 'react'

export const LOGO_ACCEPT = 'image/png,image/jpeg,image/webp,image/gif,image/svg+xml'
export const LOGO_MAX_BYTES = 2 * 1024 * 1024

type LogoUploadProps = {
  file: File | null
  existingUrl?: string | null
  onChange: (file: File | null) => void
  onRemoveExisting?: () => void
  error?: string
  disabled?: boolean
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export default function LogoUpload({
  file,
  existingUrl,
  onChange,
  onRemoveExisting,
  error,
  disabled,
}: LogoUploadProps) {
  const inputId = useId()
  const hintId = `${inputId}-hint`
  const errorId = `${inputId}-error`
  const inputRef = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)
  const [preview, setPreview] = useState<string | null>(null)

  useEffect(() => {
    if (!file) {
      setPreview(null)
      return
    }
    const url = URL.createObjectURL(file)
    setPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [file])

  useEffect(() => {
    if (!file && inputRef.current) inputRef.current.value = ''
  }, [file])

  function openPicker() {
    if (!disabled) inputRef.current?.click()
  }

  function onInputChange(event: ChangeEvent<HTMLInputElement>) {
    onChange(event.target.files?.[0] || null)
  }

  function onDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault()
    setDragging(false)
    if (disabled) return
    const dropped = event.dataTransfer.files?.[0]
    if (dropped) onChange(dropped)
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      openPicker()
    }
  }

  const describedBy = error ? `${hintId} ${errorId}` : hintId

  return (
    <div className="cmp-field">
      <label className="cmp-label" htmlFor={inputId}>
        Company Logo <span className="cmp-optional">(optional)</span>
      </label>

      <input
        ref={inputRef}
        id={inputId}
        type="file"
        accept={LOGO_ACCEPT}
        className="cmp-visually-hidden"
        onChange={onInputChange}
        disabled={disabled}
        aria-describedby={describedBy}
        aria-invalid={Boolean(error)}
        tabIndex={-1}
      />

      {file && preview ? (
        <div className={`cmp-logo-file${error ? ' has-error' : ''}`}>
          <img src={preview} alt="Selected logo preview" className="cmp-logo-thumb" />
          <div className="cmp-logo-file-meta">
            <span className="cmp-logo-file-name" title={file.name}>
              {file.name}
            </span>
            <span className="cmp-logo-file-size">{formatSize(file.size)}</span>
          </div>
          <button
            type="button"
            className="cmp-icon-btn"
            onClick={() => onChange(null)}
            disabled={disabled}
            aria-label={`Remove ${file.name}`}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
              <path d="M6 6l12 12M18 6 6 18" strokeLinecap="round" />
            </svg>
          </button>
        </div>
      ) : existingUrl ? (
        <div className="cmp-logo-file">
          <img src={existingUrl} alt="Current company logo" className="cmp-logo-thumb" />
          <div className="cmp-logo-file-meta">
            <span className="cmp-logo-file-name">Current logo</span>
            <span className="cmp-logo-file-size">Remove to upload a new one</span>
          </div>
          <button
            type="button"
            className="cmp-icon-btn"
            onClick={() => onRemoveExisting?.()}
            disabled={disabled}
            aria-label="Remove current logo"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
              <path d="M6 6l12 12M18 6 6 18" strokeLinecap="round" />
            </svg>
          </button>
        </div>
      ) : (
        <div
          role="button"
          tabIndex={disabled ? -1 : 0}
          className={`cmp-dropzone${dragging ? ' dragging' : ''}${error ? ' has-error' : ''}${
            disabled ? ' disabled' : ''
          }`}
          onClick={openPicker}
          onKeyDown={onKeyDown}
          onDragOver={(event) => {
            event.preventDefault()
            if (!disabled) setDragging(true)
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
          aria-describedby={describedBy}
          aria-label="Upload company logo"
        >
          <span className="cmp-dropzone-icon" aria-hidden>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
              <path d="M12 15.5V4.5M7.5 9 12 4.5 16.5 9" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M4.5 15v3a1.5 1.5 0 0 0 1.5 1.5h12a1.5 1.5 0 0 0 1.5-1.5v-3" strokeLinecap="round" />
            </svg>
          </span>
          <span className="cmp-dropzone-title">
            <strong>Click to upload</strong> or drag and drop
          </span>
          <span className="cmp-dropzone-hint" id={hintId}>
            PNG, JPG, WEBP, GIF or SVG up to 2MB
          </span>
        </div>
      )}

      {error ? (
        <p className="cmp-field-error" id={errorId} role="alert">
          {error}
        </p>
      ) : null}
    </div>
  )
}
