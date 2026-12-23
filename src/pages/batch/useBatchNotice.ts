/** Lightweight in-page notifications matching batch-notice styles. */

import { useCallback, useEffect, useRef, useState } from 'react'

export type BatchNoticeTone = 'success' | 'error' | 'info'

export type BatchNotice = {
  tone: BatchNoticeTone
  message: string
}

export function useBatchNotice(autoClearMs = 4500) {
  const [notice, setNoticeState] = useState<BatchNotice | null>(null)
  const timerRef = useRef<number | null>(null)

  const clearNotice = useCallback(() => {
    if (timerRef.current) {
      window.clearTimeout(timerRef.current)
      timerRef.current = null
    }
    setNoticeState(null)
  }, [])

  const showNotice = useCallback(
    (tone: BatchNoticeTone, message: string) => {
      if (timerRef.current) window.clearTimeout(timerRef.current)
      setNoticeState({ tone, message })
      if (autoClearMs > 0 && tone !== 'error') {
        timerRef.current = window.setTimeout(() => {
          setNoticeState(null)
          timerRef.current = null
        }, autoClearMs)
      }
    },
    [autoClearMs],
  )

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current)
    }
  }, [])

  return { notice, showNotice, clearNotice }
}
