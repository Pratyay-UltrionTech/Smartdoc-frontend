import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

export type ConfirmOptions = {
  title: string
  message: ReactNode
  confirmLabel?: string
  cancelLabel?: string
  tone?: 'danger' | 'warning' | 'default'
}

type ConfirmFn = (options: ConfirmOptions) => Promise<boolean>

const ConfirmContext = createContext<ConfirmFn | null>(null)

type PendingConfirm = ConfirmOptions & { resolve: (ok: boolean) => void }

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [pending, setPending] = useState<PendingConfirm | null>(null)
  const confirmBtnRef = useRef<HTMLButtonElement | null>(null)

  const confirm = useCallback<ConfirmFn>(
    (options) =>
      new Promise<boolean>((resolve) => {
        setPending({ ...options, resolve })
      }),
    [],
  )

  const close = useCallback(
    (ok: boolean) => {
      setPending((current) => {
        current?.resolve(ok)
        return null
      })
    },
    [],
  )

  useEffect(() => {
    if (!pending) return
    confirmBtnRef.current?.focus()
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') close(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [pending, close])

  const tone = pending?.tone ?? 'danger'

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      {pending
        ? createPortal(
            <div
              className="cmp-modal-backdrop confirm-backdrop"
              role="alertdialog"
              aria-modal="true"
              aria-labelledby="confirm-dialog-title"
              onClick={(event) => {
                if (event.target === event.currentTarget) close(false)
              }}
            >
              <div className={`confirm-dialog ${tone}`}>
                <div className="confirm-icon" aria-hidden>
                  {tone === 'danger' ? (
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M4 7h16M10 11v6M14 11v6M5 7l1 12a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2l1-12M9 7V4h6v3" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  ) : (
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M12 9v4M12 17h.01M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  )}
                </div>
                <h2 id="confirm-dialog-title" className="confirm-title">
                  {pending.title}
                </h2>
                <div className="confirm-message">{pending.message}</div>
                <div className="confirm-actions">
                  <button type="button" className="udi-btn udi-btn-ghost" onClick={() => close(false)}>
                    {pending.cancelLabel ?? 'Cancel'}
                  </button>
                  <button
                    ref={confirmBtnRef}
                    type="button"
                    className={`udi-btn confirm-ok ${tone}`}
                    onClick={() => close(true)}
                  >
                    {pending.confirmLabel ?? 'Delete'}
                  </button>
                </div>
              </div>
            </div>,
            document.body,
          )
        : null}
    </ConfirmContext.Provider>
  )
}

export function useConfirm(): ConfirmFn {
  const ctx = useContext(ConfirmContext)
  if (!ctx) throw new Error('useConfirm must be used inside ConfirmProvider')
  return ctx
}
