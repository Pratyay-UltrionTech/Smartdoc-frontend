import { useEffect, useMemo, useRef, useState } from 'react'
import {
  deleteBlob,
  deleteMultipleBlobs,
  formatBytes,
  uploadMultiDocs,
  type MultiDocFileRow,
} from '../api/multiDoc'
import MultiDocChatPanel from '../components/MultiDocChatPanel'

export default function IntelligentQnAPage() {
  const inputRef = useRef<HTMLInputElement>(null)
  const rowsRef = useRef<MultiDocFileRow[]>([])
  const [pendingFiles, setPendingFiles] = useState<File[]>([])
  const [rows, setRows] = useState<MultiDocFileRow[]>([])
  const [uploading, setUploading] = useState(false)
  const [message, setMessage] = useState('')
  const [chatOpen, setChatOpen] = useState(false)

  useEffect(() => {
    rowsRef.current = rows
  }, [rows])

  useEffect(() => {
    function cleanup() {
      const blobNames = rowsRef.current
        .filter((row) => row.status === 'Uploaded' && row.blob_name)
        .map((row) => row.blob_name as string)

      if (!blobNames.length) return

      const payload = JSON.stringify({ blob_names: blobNames })
      if (navigator.sendBeacon) {
        const blob = new Blob([payload], { type: 'application/json' })
        navigator.sendBeacon('/api/delete-multiple-blobs', blob)
      } else {
        void deleteMultipleBlobs(blobNames)
      }
    }

    window.addEventListener('beforeunload', cleanup)
    return () => {
      window.removeEventListener('beforeunload', cleanup)
    }
  }, [])

  const blobNames = useMemo(
    () =>
      rows
        .filter((row) => row.status === 'Uploaded' && row.blob_name)
        .map((row) => row.blob_name as string),
    [rows],
  )

  const selectionLabel = useMemo(() => {
    if (!pendingFiles.length) return 'No file chosen'
    if (pendingFiles.length === 1) return pendingFiles[0].name
    return `${pendingFiles.length} files chosen`
  }, [pendingFiles])

  function handleFilePick(fileList: FileList | null) {
    const files = fileList ? Array.from(fileList) : []
    setPendingFiles(files)
    setMessage('')
  }

  async function handleUpload() {
    if (!pendingFiles.length) {
      setMessage('Choose one or more files to upload.')
      return
    }

    const files = pendingFiles
    setUploading(true)
    setMessage('')

    const placeholders: MultiDocFileRow[] = files.map((file) => ({
      localId: crypto.randomUUID(),
      name: file.name,
      date: new Date().toISOString().slice(0, 16).replace('T', ' '),
      status: 'Uploading',
      size: file.size,
    }))

    setRows((prev) => [...placeholders, ...prev])
    setPendingFiles([])
    if (inputRef.current) inputRef.current.value = ''

    try {
      const results = await uploadMultiDocs(files)
      setRows((prev) => {
        const next = [...prev]
        for (let index = 0; index < placeholders.length; index += 1) {
          const placeholder = placeholders[index]
          const result = results[index]
          const rowIndex = next.findIndex((row) => row.localId === placeholder.localId)
          if (rowIndex < 0) continue

          if (!result) {
            next[rowIndex] = {
              ...next[rowIndex],
              status: 'Failed',
              error: 'No response for this file.',
            }
            continue
          }

          next[rowIndex] = {
            ...next[rowIndex],
            name: result.name,
            date: result.date,
            status: result.status,
            size: result.size,
            blob_name: result.blob_name,
            chunk_count: result.chunk_count,
            error: result.error,
          }
        }
        return next
      })

      const failed = results.filter((item) => item.status === 'Failed').length
      const uploaded = results.length - failed
      setMessage(
        failed
          ? `Uploaded ${uploaded}, failed ${failed}.`
          : `Uploaded ${uploaded} document${uploaded === 1 ? '' : 's'}.`,
      )
    } catch (error) {
      setRows((prev) =>
        prev.map((row) =>
          placeholders.some((item) => item.localId === row.localId)
            ? {
                ...row,
                status: 'Failed',
                error: error instanceof Error ? error.message : 'Upload failed',
              }
            : row,
        ),
      )
      setMessage(error instanceof Error ? error.message : 'Upload failed.')
    } finally {
      setUploading(false)
    }
  }

  async function handleDelete(row: MultiDocFileRow) {
    if (row.blob_name && row.status === 'Uploaded') {
      try {
        await deleteBlob(row.blob_name)
      } catch (error) {
        setMessage(error instanceof Error ? error.message : 'Delete failed.')
        return
      }
    }
    setRows((prev) => prev.filter((item) => item.localId !== row.localId))
  }

  return (
    <div className="di-layout di-upload-layout mdq-layout">
      <section className="di-panel di-left">
        <div className="di-section">
          <h2 className="di-section-title">Upload</h2>

          <div className="di-file-picker">
            <input
              ref={inputRef}
              id="mdq-file-input"
              type="file"
              accept=".pdf,.docx,.txt"
              multiple
              className="di-file-input"
              onChange={(event) => handleFilePick(event.target.files)}
            />
            <label htmlFor="mdq-file-input" className="di-file-choose">
              Choose Files
            </label>
            <span className="di-file-label" title={selectionLabel}>
              {selectionLabel}
            </span>
          </div>

          <button
            type="button"
            className="di-primary"
            onClick={() => void handleUpload()}
            disabled={uploading || !pendingFiles.length}
          >
            {uploading ? 'Uploading…' : 'Upload'}
          </button>

          {message ? (
            <p className={`di-status ${message.includes('fail') ? 'di-status-error' : 'di-status-done'}`}>
              {message}
            </p>
          ) : null}
        </div>
      </section>

      <section className="di-panel di-right di-files-panel">
        <div className="di-section di-files-head">
          <h2 className="di-section-title">Uploaded Files</h2>
        </div>

        <div className="di-section di-files-body">
          <div className="di-files-table-shell">
            <div className="di-files-table-scroll">
              <table className="mdq-table di-files-table">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Date Uploaded</th>
                    <th>Status</th>
                    <th>Size</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="di-files-empty">
                        No files uploaded yet
                      </td>
                    </tr>
                  ) : (
                    rows.map((row) => (
                      <tr key={row.localId}>
                        <td>
                          <div className="mdq-file-name">{row.name}</div>
                          {row.error ? <div className="mdq-file-error">{row.error}</div> : null}
                        </td>
                        <td>{row.date}</td>
                        <td>
                          <span className={`mdq-status mdq-status-${row.status.toLowerCase()}`}>
                            {row.status}
                          </span>
                        </td>
                        <td>{formatBytes(row.size)}</td>
                        <td>
                          <button
                            type="button"
                            className="mdq-delete"
                            onClick={() => void handleDelete(row)}
                            aria-label={`Delete ${row.name}`}
                            disabled={row.status === 'Uploading'}
                          >
                            Delete
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>

      <MultiDocChatPanel
        blobNames={blobNames}
        fileCount={blobNames.length}
        open={chatOpen}
        onOpenChange={setChatOpen}
      />
    </div>
  )
}
