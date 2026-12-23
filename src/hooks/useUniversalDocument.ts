import { useCallback, useEffect, useRef, useState } from 'react'
import {
  getUniversalDocument,
  listUniversalDocuments,
  uploadUniversalDocument,
  type UniversalUploadResponse,
} from '../api/universalDocuments'

export type ProcessingStage =
  | 'idle'
  | 'uploading'
  | 'quality'
  | 'ocr'
  | 'clean'
  | 'classify'
  | 'analyze'
  | 'structure'
  | 'done'
  | 'error'

export type WorkspaceTab = 'analyze' | 'history'

const STAGE_ORDER: ProcessingStage[] = [
  'uploading',
  'quality',
  'ocr',
  'clean',
  'classify',
  'analyze',
  'structure',
]

export function useUniversalDocument() {
  const [file, setFile] = useState<File | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [result, setResult] = useState<UniversalUploadResponse | null>(null)
  const [stage, setStage] = useState<ProcessingStage>('idle')
  const [error, setError] = useState<string | null>(null)
  const [progress, setProgress] = useState<number | null>(null)
  const [tab, setTab] = useState<WorkspaceTab>('analyze')
  const [history, setHistory] = useState<UniversalUploadResponse[]>([])
  const [historyLoading, setHistoryLoading] = useState(false)
  const timersRef = useRef<number[]>([])

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl)
      timersRef.current.forEach((id) => window.clearTimeout(id))
    }
  }, [previewUrl])

  const refreshHistory = useCallback(async () => {
    setHistoryLoading(true)
    try {
      const response = await listUniversalDocuments()
      setHistory(response.items || [])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load history.')
    } finally {
      setHistoryLoading(false)
    }
  }, [])

  useEffect(() => {
    void refreshHistory()
  }, [refreshHistory])

  function clearTimers() {
    timersRef.current.forEach((id) => window.clearTimeout(id))
    timersRef.current = []
  }

  function selectFile(next: File | null) {
    clearTimers()
    if (previewUrl) URL.revokeObjectURL(previewUrl)
    setFile(next)
    setPreviewUrl(next ? URL.createObjectURL(next) : null)
    setResult(null)
    setStage('idle')
    setError(null)
    setProgress(null)
    setTab('analyze')
  }

  function startStageAnimation() {
    clearTimers()
    setProgress(6)
    STAGE_ORDER.forEach((item, index) => {
      const timer = window.setTimeout(() => {
        setStage(item)
        setProgress(Math.min(94, 8 + index * 13))
      }, index * 1100)
      timersRef.current.push(timer)
    })
  }

  async function runUpload() {
    if (!file) {
      setError('Choose a document first.')
      setStage('error')
      return
    }

    setError(null)
    setResult(null)
    setStage('uploading')
    setProgress(5)
    setTab('analyze')
    startStageAnimation()

    try {
      const response = await uploadUniversalDocument(file)
      clearTimers()
      setProgress(100)
      setResult(response)
      setStage('done')
      void refreshHistory()
    } catch (err) {
      clearTimers()
      setProgress(null)
      setStage('error')
      setError(err instanceof Error ? err.message : 'Extraction failed.')
    }
  }

  async function openHistoryItem(id: string) {
    setError(null)
    setProgress(null)
    setTab('analyze')
    try {
      const response = await getUniversalDocument(id)
      if (previewUrl) URL.revokeObjectURL(previewUrl)
      setFile(null)
      setPreviewUrl(response.blob_url)
      setResult(response)
      setStage('done')
    } catch (err) {
      setStage('error')
      setError(err instanceof Error ? err.message : 'Unable to open extraction.')
    }
  }

  const processing = STAGE_ORDER.includes(stage)

  return {
    file,
    previewUrl,
    result,
    stage,
    error,
    progress,
    processing,
    tab,
    setTab,
    history,
    historyLoading,
    selectFile,
    runUpload,
    refreshHistory,
    openHistoryItem,
  }
}
