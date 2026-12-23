import { useEffect, useMemo, useState } from 'react'
import {
  analyzePiiDocument,
  base64ToObjectUrl,
  type PiiAnalyzeResponse,
} from '../../api/pii'
import PiiDocumentViewer from '../../components/pii/PiiDocumentViewer'
import PiiEntitiesTable from '../../components/pii/PiiEntitiesTable'
import PiiUploader from '../../components/pii/PiiUploader'

type Notice = {
  tone: 'success' | 'error' | 'info'
  message: string
} | null

export default function PiiDetectorPage() {
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [originalUrl, setOriginalUrl] = useState<string | null>(null)
  const [maskedUrl, setMaskedUrl] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [notice, setNotice] = useState<Notice>(null)
  const [result, setResult] = useState<PiiAnalyzeResponse | null>(null)

  const [localTxtPreview, setLocalTxtPreview] = useState<string | null>(null)

  useEffect(() => {
    if (!selectedFile) {
      setLocalTxtPreview(null)
      return
    }
    if (!selectedFile.name.toLowerCase().endsWith('.txt')) {
      setLocalTxtPreview(null)
      return
    }
    let cancelled = false
    void selectedFile.text().then((text) => {
      if (!cancelled) setLocalTxtPreview(text)
    })
    return () => {
      cancelled = true
    }
  }, [selectedFile])

  useEffect(() => {
    if (!selectedFile) {
      setOriginalUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev)
        return null
      })
      return
    }
    const next = URL.createObjectURL(selectedFile)
    setOriginalUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev)
      return next
    })
    return () => URL.revokeObjectURL(next)
  }, [selectedFile])

  useEffect(() => {
    if (!result?.masked_file_base64) {
      setMaskedUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev)
        return null
      })
      return
    }
    const next = base64ToObjectUrl(result.masked_file_base64, result.masked_content_type)
    setMaskedUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev)
      return next
    })
    return () => URL.revokeObjectURL(next)
  }, [result])

  const originalTextPreview = useMemo(() => {
    if (!selectedFile) return null
    const name = selectedFile.name.toLowerCase()
    if (name.endsWith('.txt')) return localTxtPreview
    if (name.endsWith('.docx')) return result?.original_text ?? null
    return null
  }, [selectedFile, localTxtPreview, result])

  const maskedTextPreview = useMemo(() => {
    if (!result) return null
    const ext = (result.file_extension || '').toLowerCase()
    if (ext === '.txt' || ext === '.docx') return result.masked_text
    return null
  }, [result])

  async function handleAnalyze() {
    if (!selectedFile || loading) return
    setLoading(true)
    setNotice({ tone: 'info', message: 'Extracting text and detecting PII / PHI…' })
    try {
      const response = await analyzePiiDocument(selectedFile)
      setResult(response)
      const count = response.entities.length
      setNotice({
        tone: 'success',
        message:
          count === 0
            ? 'Analysis complete. No PII/PHI entities found.'
            : `Analysis complete. Detected ${count} entit${count === 1 ? 'y' : 'ies'}.`,
      })
    } catch (error) {
      const message = error instanceof Error ? error.message : 'PII/PHI analysis failed.'
      setNotice({ tone: 'error', message })
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="pii-page">
      <header className="pii-hero">
        <div className="pii-hero-copy">
          <p className="pii-eyebrow">Privacy & compliance assist</p>
          <h1>PII & PHI Detector</h1>
          <p className="pii-hero-lead">
            Upload a document to detect personally identifiable and protected health
            information, then review the original document beside a masked copy.
          </p>
        </div>
      </header>

      <section className="pii-panel">
        <h2>Upload File</h2>
        <PiiUploader
          disabled={loading}
          selectedFile={selectedFile}
          onFileSelected={(file) => {
            setSelectedFile(file)
            setResult(null)
            setNotice(null)
          }}
          onAnalyze={handleAnalyze}
        />
        {notice ? (
          <p
            className={`pii-notice ${notice.tone}${loading ? ' processing' : ''}`}
            role="status"
            aria-live="polite"
          >
            {notice.message}
          </p>
        ) : null}
      </section>

      <div className="pii-results-grid">
        <div className="pii-panel pii-panel-viewer">
          <PiiDocumentViewer
            title="Original Document"
            subtitle={selectedFile?.name || 'No file selected'}
            fileUrl={originalUrl}
            fileName={selectedFile?.name || null}
            textContent={originalTextPreview}
            emptyMessage="Upload a PDF, DOCX, or TXT file to preview the original document."
            downloadLabel="Download original"
          />
        </div>

        <div className="pii-panel pii-panel-viewer">
          <PiiDocumentViewer
            title="Masked Document"
            subtitle={result?.masked_filename || 'Generated after analysis'}
            fileUrl={maskedUrl}
            fileName={result?.masked_filename || null}
            textContent={maskedTextPreview}
            emptyMessage="Run detection to generate a masked PDF, DOCX, or TXT."
            downloadLabel="Download masked"
          />
        </div>
      </div>

      <section className="pii-panel">
        <div className="pii-panel-head">
          <h2>Detected Entities</h2>
          {result ? (
            <span className="pii-count-badge">{result.entities.length} found</span>
          ) : null}
        </div>
        {loading ? (
          <p className="pii-notice info processing">Detecting entities…</p>
        ) : (
          <PiiEntitiesTable entities={result?.entities ?? []} />
        )}
      </section>
    </div>
  )
}
