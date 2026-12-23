import { useRef, useState, type DragEvent } from 'react'
import { batchFileExtension, BATCH_ALLOWED_EXTENSIONS, BATCH_MAX_FILE_BYTES, BATCH_MAX_FILES, BATCH_UPLOAD_ACCEPT, formatBatchBytes, type BatchJob } from '../../api/batch'

export function validateBatchFiles(files: File[]): string | null {
  if (!files.length) return 'Select at least one file.'
  if (files.length > BATCH_MAX_FILES) {
    return `Maximum ${BATCH_MAX_FILES} files per upload.`
  }
  for (const file of files) {
    const ext = batchFileExtension(file.name)
    if (!ext || !(BATCH_ALLOWED_EXTENSIONS as readonly string[]).includes(ext)) {
      return `Unsupported file type for ${file.name}. Allowed: PDF, DOCX, TXT, PNG, JPG, JPEG.`
    }
    if (file.size <= 0) return `${file.name} is empty.`
    if (file.size > BATCH_MAX_FILE_BYTES) {
      return `${file.name} exceeds the 40 MB limit.`
    }
  }
  return null
}

type BatchUploadModalProps = {
  job: BatchJob
  uploading: boolean
  onClose: () => void
  onUpload: (files: File[]) => Promise<void>
}

export default function BatchUploadModal({
  job,
  uploading,
  onClose,
  onUpload,
}: BatchUploadModalProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [files, setFiles] = useState<File[]>([])
  const [over, setOver] = useState(false)
  const [localError, setLocalError] = useState<string | null>(null)

  function addFiles(incoming: FileList | File[] | null) {
    const next = incoming ? Array.from(incoming) : []
    if (!next.length) return
    const merged = [...files, ...next]
    const error = validateBatchFiles(merged)
    if (error) {
      setLocalError(error)
      return
    }
    setLocalError(null)
    setFiles(merged)
  }

  function removeFile(index: number) {
    setFiles((prev) => prev.filter((_, i) => i !== index))
    setLocalError(null)
  }

  async function handleSubmit() {
    const error = validateBatchFiles(files)
    if (error) {
      setLocalError(error)
      return
    }
    setLocalError(null)
    await onUpload(files)
  }

  return (
    <div
      className="batch-modal-backdrop"
      role="presentation"
      onClick={() => {
        if (!uploading) onClose()
      }}
    >
      <div
        className="batch-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="batch-upload-modal-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="batch-modal-head">
          <div>
            <h3 id="batch-upload-modal-title">Upload documents</h3>
            <p>Files are attached to this batch job. Document type is inherited from the job.</p>
          </div>
          <button
            type="button"
            className="udi-btn udi-btn-ghost"
            onClick={onClose}
            disabled={uploading}
            aria-label="Close"
          >
            Close
          </button>
        </div>

        <div className="batch-modal-meta">
          <label className="batch-field">
            <span>Job Name</span>
            <input type="text" value={job.name} readOnly />
          </label>
          <label className="batch-field">
            <span>Document Type</span>
            <input type="text" value={job.document_type} readOnly />
          </label>
        </div>

        {localError ? <p className="batch-notice error">{localError}</p> : null}

        <div
          className={`batch-dropzone${over ? ' over' : ''}${uploading ? ' busy' : ''}`}
          onDragOver={(event: DragEvent<HTMLDivElement>) => {
            event.preventDefault()
            setOver(true)
          }}
          onDragLeave={() => setOver(false)}
          onDrop={(event: DragEvent<HTMLDivElement>) => {
            event.preventDefault()
            setOver(false)
            if (!uploading) addFiles(event.dataTransfer.files)
          }}
          onClick={() => {
            if (!uploading) inputRef.current?.click()
          }}
          role="button"
          tabIndex={0}
          onKeyDown={(event) => {
            if (event.key === 'Enter' || event.key === ' ') {
              event.preventDefault()
              if (!uploading) inputRef.current?.click()
            }
          }}
        >
          <input
            ref={inputRef}
            type="file"
            accept={BATCH_UPLOAD_ACCEPT}
            multiple
            hidden
            disabled={uploading}
            onChange={(event) => {
              addFiles(event.target.files)
              event.target.value = ''
            }}
          />
          <p className="batch-drop-title">{uploading ? 'Uploading…' : 'Drop files here'}</p>
          <p className="batch-drop-sub">PDF, DOCX, TXT, PNG, JPG · up to 20 files · 40 MB each</p>
        </div>

        <div className="batch-modal-actions">
          <button
            type="button"
            className="udi-btn udi-btn-secondary"
            disabled={uploading}
            onClick={() => inputRef.current?.click()}
          >
            Choose Files
          </button>
          <button
            type="button"
            className="udi-btn udi-btn-primary"
            disabled={uploading || files.length === 0}
            onClick={() => void handleSubmit()}
          >
            {uploading ? 'Uploading…' : 'Upload'}
          </button>
        </div>

        {files.length > 0 ? (
          <ul className="batch-file-list">
            {files.map((file, index) => (
              <li key={`${file.name}-${file.size}-${index}`}>
                <span>
                  {file.name} · {formatBatchBytes(file.size)}
                </span>
                <button
                  type="button"
                  className="udi-btn udi-btn-ghost"
                  disabled={uploading}
                  onClick={() => removeFile(index)}
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </div>
  )
}
