import { useRef, useState, type DragEvent } from 'react'
import {
  PII_SUPPORTED_ACCEPT,
  formatBytes,
  validatePiiFile,
} from '../../api/pii'

type PiiUploaderProps = {
  disabled?: boolean
  selectedFile: File | null
  onFileSelected: (file: File | null) => void
  onAnalyze: () => void
  error?: string | null
}

export default function PiiUploader({
  disabled = false,
  selectedFile,
  onFileSelected,
  onAnalyze,
  error = null,
}: PiiUploaderProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [over, setOver] = useState(false)
  const [localError, setLocalError] = useState<string | null>(null)

  function applyFile(file: File | null) {
    if (!file) {
      onFileSelected(null)
      setLocalError(null)
      return
    }
    const validation = validatePiiFile(file)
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
    <section className="pii-uploader" aria-label="PII document upload">
      <div
        className={`pii-dropzone${over ? ' over' : ''}${selectedFile ? ' has-file' : ''}`}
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
          accept={PII_SUPPORTED_ACCEPT}
          hidden
          disabled={disabled}
          onChange={(event) => {
            applyFile(event.target.files?.[0] ?? null)
            event.target.value = ''
          }}
        />
        <div className="pii-drop-visual" aria-hidden>
          <span className="pii-drop-orb" />
          <span className="pii-drop-orb secondary" />
        </div>
        <p className="pii-drop-title">
          {selectedFile ? selectedFile.name : 'Drop a document here, or click to browse'}
        </p>
        <p className="pii-drop-sub">
          {selectedFile
            ? formatBytes(selectedFile.size)
            : 'PDF, DOCX, or TXT · up to 40 MB'}
        </p>
      </div>

      {message ? <p className="pii-upload-error">{message}</p> : null}

      <div className="pii-uploader-actions">
        <button
          type="button"
          className="udi-btn udi-btn-primary"
          disabled={disabled || !selectedFile}
          onClick={onAnalyze}
        >
          {disabled ? 'Analyzing…' : 'Detect PII & PHI'}
        </button>
        <button
          type="button"
          className="udi-btn udi-btn-ghost"
          disabled={disabled || !selectedFile}
          onClick={() => applyFile(null)}
        >
          Clear
        </button>
      </div>
    </section>
  )
}
