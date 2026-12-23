import { useEffect, useRef, useState } from 'react'
import { chatMultiDoc } from '../api/multiDoc'

type ChatMessage = {
  id: string
  role: 'user' | 'assistant'
  content: string
  sources?: string[]
}

type MultiDocChatPanelProps = {
  blobNames: string[]
  fileCount: number
  open: boolean
  onOpenChange: (open: boolean) => void
}

export default function MultiDocChatPanel({
  blobNames,
  fileCount,
  open,
  onOpenChange,
}: MultiDocChatPanelProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [input, setInput] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const [fullscreen, setFullscreen] = useState(false)
  const [size, setSize] = useState({ width: 420, height: 560 })
  const resizing = useRef(false)
  const start = useRef({ x: 0, y: 0, width: 0, height: 0 })
  const listRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' })
  }, [messages, open])

  useEffect(() => {
    function onMove(event: MouseEvent) {
      if (!resizing.current) return
      const nextWidth = Math.min(
        Math.max(340, start.current.width + (start.current.x - event.clientX)),
        window.innerWidth - 24,
      )
      const nextHeight = Math.min(
        Math.max(420, start.current.height + (start.current.y - event.clientY)),
        window.innerHeight - 24,
      )
      setSize({ width: nextWidth, height: nextHeight })
    }

    function onUp() {
      resizing.current = false
    }

    window.addEventListener('mousemove', onMove)
    window.addEventListener('mouseup', onUp)
    return () => {
      window.removeEventListener('mousemove', onMove)
      window.removeEventListener('mouseup', onUp)
    }
  }, [])

  async function sendMessage() {
    const question = input.trim()
    if (!question || sending) return
    if (!blobNames.length) {
      setError('Upload at least one document first.')
      return
    }

    setError('')
    setInput('')
    setMessages((prev) => [
      ...prev,
      { id: crypto.randomUUID(), role: 'user', content: question },
    ])
    setSending(true)

    try {
      const result = await chatMultiDoc(question, blobNames)
      setMessages((prev) => [
        ...prev,
        {
          id: crypto.randomUUID(),
          role: 'assistant',
          content: result.answer,
          sources: result.sources || [],
        },
      ])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Chat failed.')
    } finally {
      setSending(false)
    }
  }

  if (!open) {
    return (
      <button
        type="button"
        className="mdq-fab"
        onClick={() => onOpenChange(true)}
        aria-label="Open chat"
      >
        <svg
          className="mdq-fab-icon"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          aria-hidden="true"
        >
          <path d="M5 6.5A2.5 2.5 0 0 1 7.5 4h9A2.5 2.5 0 0 1 19 6.5v7A2.5 2.5 0 0 1 16.5 16H10l-4 3.5V6.5Z" />
          <path d="M8.5 9h7M8.5 12h4.5" strokeLinecap="round" />
        </svg>
        Chat
        {fileCount > 0 ? <span className="mdq-fab-count">{fileCount}</span> : null}
      </button>
    )
  }

  const panelStyle = fullscreen
    ? undefined
    : { width: size.width, height: size.height }

  return (
    <div className={`mdq-panel${fullscreen ? ' fullscreen' : ''}`} style={panelStyle}>
      {!fullscreen ? (
        <div
          className="mdq-resize"
          onMouseDown={(event) => {
            resizing.current = true
            start.current = {
              x: event.clientX,
              y: event.clientY,
              width: size.width,
              height: size.height,
            }
          }}
          title="Drag to resize"
        />
      ) : null}

      <header className="mdq-panel-head">
        <div>
          <h3>Multi-Doc Q&A</h3>
          <p>{fileCount} file{fileCount === 1 ? '' : 's'} in scope</p>
        </div>
        <div className="mdq-panel-actions">
          <button type="button" onClick={() => setFullscreen((value) => !value)}>
            {fullscreen ? 'Exit' : 'Full'}
          </button>
          <button type="button" onClick={() => onOpenChange(false)}>
            Close
          </button>
        </div>
      </header>

      <div className="mdq-messages" ref={listRef}>
        {messages.length === 0 ? (
          <div className="mdq-empty">
            Ask a question across your uploaded documents. Answers stay limited to files
            currently in the table.
          </div>
        ) : (
          messages.map((message) => (
            <div key={message.id} className={`mdq-bubble mdq-${message.role}`}>
              <p>{message.content}</p>
              {message.sources && message.sources.length > 0 ? (
                <div className="mdq-sources">
                  {message.sources.map((source) => (
                    <span key={source} className="mdq-source-tag">
                      {source}
                    </span>
                  ))}
                </div>
              ) : null}
            </div>
          ))
        )}
        {sending ? <div className="mdq-typing">Thinking…</div> : null}
      </div>

      {error ? <p className="mdq-error">{error}</p> : null}

      <form
        className="mdq-composer"
        onSubmit={(event) => {
          event.preventDefault()
          void sendMessage()
        }}
      >
        <input
          value={input}
          onChange={(event) => setInput(event.target.value)}
          placeholder="Ask across your documents…"
          disabled={sending}
        />
        <button type="submit" disabled={sending || !input.trim()}>
          Send
        </button>
      </form>
    </div>
  )
}
