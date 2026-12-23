import { useRef, useState, type DragEvent } from 'react'
import {
  SUPPORTED_ACCEPT,
  formatBytes,
  validateUniversalFile,
} from '../../api/universalDocuments'

type UniversalUploaderProps = {
  disabled?: boolean
  selectedFile: File | null
  onFileSelected: (file: File | null) => void
  onUpload: () => void
  progress?: number | null
  error?: string | null
}

export default function UniversalUploader({
  disabled = false,
  selectedFile,
  onFileSelected,
  onUpload,
  progress = null,
  error = null,
}: UniversalUploaderProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [over, setOver] = useState(false)
  const [localError, setLocalError] = useState<string | null>(null)

  function applyFile(file: File | null) {
    if (!file) {
      onFileSelected(null)
      setLocalError(null)
      return
    }
    const validation = validateUniversalFile(file)
    if (validation) {
      setLocalError(validation)
      onFileSelected(null)
      return
    }
    setLocalError(null)
    onFileSelected(file)
  }

  function onDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault()
    setOver(false)
    if (disabled) return
    const file = event.dataTransfer.files?.[0] ?? null
    applyFile(file)
  }

  const message = localError || error

  return (
    <section className="udi-uploader" aria-label="Document upload">
      <div
        className={`udi-dropzone${over ? ' over' : ''}${selectedFile ? ' has-file' : ''}`}
        onDragOver={(event) => {
          event.preventDefault()
          if (!disabled) setOver(true)
        }}
        onDragLeave={() => setOver(false)}
        onDrop={onDrop}
        onClick={() => {
          if (!disabled) inputRef.current?.click()
        }}
        role="button"
        tabIndex={0}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault()
            if (!disabled) inputRef.current?.click()
          }
        }}
      >
        <input
          ref={inputRef}
          type="file"
          accept={SUPPORTED_ACCEPT}
          hidden
          disabled={disabled}
          onChange={(event) => applyFile(event.target.files?.[0] ?? null)}
        />

        <div className="udi-drop-visual" aria-hidden>
          <span className="udi-drop-orb" />
          <span className="udi-drop-orb secondary" />
        </div>

        {selectedFile ? (
          <>
            <p className="udi-drop-title">{selectedFile.name}</p>
            <p className="udi-drop-sub">{formatBytes(selectedFile.size)} · Ready to analyze</p>
          </>
        ) : (
          <>
            <p className="udi-drop-title">Drag & drop a document</p>
            <p className="udi-drop-sub">or click to browse banking, audit, voucher, and OCR files</p>
          </>
        )}
      </div>

      {progress != null ? (
        <div className="udi-progress" aria-label="Upload progress">
          <div className="udi-progress-bar" style={{ width: `${Math.min(100, progress)}%` }} />
        </div>
      ) : null}

      {message ? <p className="udi-upload-error">{message}</p> : null}

      <div className="udi-uploader-actions">
        <button
          type="button"
          className="udi-btn udi-btn-primary"
          disabled={disabled || !selectedFile}
          onClick={(event) => {
            event.stopPropagation()
            onUpload()
          }}
        >
          {disabled ? 'Processing…' : 'Upload Document'}
        </button>
        <button
          type="button"
          className="udi-btn udi-btn-ghost"
          disabled={disabled || !selectedFile}
          onClick={(event) => {
            event.stopPropagation()
            applyFile(null)
            if (inputRef.current) inputRef.current.value = ''
          }}
        >
          Clear
        </button>
      </div>
    </section>
  )
}
