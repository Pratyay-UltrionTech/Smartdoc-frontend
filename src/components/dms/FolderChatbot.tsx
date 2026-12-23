import type { KeyboardEvent, ReactNode } from 'react'
import { Fragment, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { askFolderQuestion, type FolderChatSource } from '../../api/dms'

type ChatMessage = {
  id: number
  role: 'user' | 'assistant'
  content: string
  sources?: FolderChatSource[]
  error?: boolean
  time: string
}

const SUGGESTIONS = [
  'Summarize the documents in this folder',
  'What key dates are mentioned?',
  'List all amounts and totals',
]

const conversations = new Map<string, ChatMessage[]>()
let messageId = 1

function nowLabel(): string {
  return new Date().toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })
}

function renderInline(text: string, keyPrefix: string): ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|\[[^\]]+\.[A-Za-z0-9]{2,5}\]|`[^`]+`)/g)
  return parts.map((part, idx) => {
    const key = `${keyPrefix}-${idx}`
    if (part.startsWith('**') && part.endsWith('**')) {
      return <strong key={key}>{part.slice(2, -2)}</strong>
    }
    if (part.startsWith('`') && part.endsWith('`')) {
      return <code key={key}>{part.slice(1, -1)}</code>
    }
    if (/^\[[^\]]+\.[A-Za-z0-9]{2,5}\]$/.test(part)) {
      return (
        <span key={key} className="fcb-cite" title={part.slice(1, -1)}>
          {part.slice(1, -1)}
        </span>
      )
    }
    return <Fragment key={key}>{part}</Fragment>
  })
}

function renderMarkdown(text: string): ReactNode[] {
  const lines = text.split('\n')
  const blocks: ReactNode[] = []
  let list: { ordered: boolean; items: string[] } | null = null

  const flushList = () => {
    if (!list) return
    const key = `l-${blocks.length}`
    const items = list.items.map((item, i) => <li key={i}>{renderInline(item, `${key}-${i}`)}</li>)
    blocks.push(list.ordered ? <ol key={key}>{items}</ol> : <ul key={key}>{items}</ul>)
    list = null
  }

  lines.forEach((raw, idx) => {
    const line = raw.trimEnd()
    const bullet = line.match(/^\s*[-*•]\s+(.*)$/)
    const numbered = line.match(/^\s*\d+[.)]\s+(.*)$/)
    if (bullet || numbered) {
      const ordered = Boolean(numbered)
      if (!list || list.ordered !== ordered) {
        flushList()
        list = { ordered, items: [] }
      }
      list.items.push((bullet ? bullet[1] : numbered![1]) || '')
      return
    }
    flushList()
    if (!line.trim()) return
    const heading = line.match(/^#{1,4}\s+(.*)$/)
    blocks.push(
      <p key={`p-${idx}`} className={heading ? 'fcb-md-heading' : undefined}>
        {renderInline(heading ? heading[1] : line, `p-${idx}`)}
      </p>,
    )
  })
  flushList()
  return blocks
}

function SparkleIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
      <path
        d="M12 3.5l1.9 4.6 4.6 1.9-4.6 1.9L12 16.5l-1.9-4.6L5.5 10l4.6-1.9L12 3.5Z"
        strokeLinejoin="round"
      />
      <path d="M18.5 15.5v4M16.5 17.5h4" strokeLinecap="round" />
    </svg>
  )
}

export default function FolderChatbot({
  projectId,
  folderId,
  folderName,
}: {
  projectId: string
  folderId: string
  folderName: string
}) {
  const convoKey = `${projectId}:${folderId}`
  const [open, setOpen] = useState(false)
  const [messages, setMessages] = useState<ChatMessage[]>(() => conversations.get(convoKey) || [])
  const [input, setInput] = useState('')
  const [sending, setSending] = useState(false)
  const scrollRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    setMessages(conversations.get(convoKey) || [])
    setInput('')
  }, [convoKey])

  useEffect(() => {
    conversations.set(convoKey, messages)
  }, [convoKey, messages])

  useEffect(() => {
    const el = scrollRef.current
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' })
  }, [messages, sending, open])

  useEffect(() => {
    if (open) window.setTimeout(() => inputRef.current?.focus(), 60)
  }, [open, convoKey])

  useEffect(() => {
    const el = inputRef.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight, 120)}px`
  }, [input])

  async function send(text: string) {
    const question = text.trim()
    if (!question || sending) return
    const history = messages
      .filter((m) => !m.error)
      .map((m) => ({ role: m.role, content: m.content }))
    const userMsg: ChatMessage = { id: messageId++, role: 'user', content: question, time: nowLabel() }
    setMessages((prev) => [...prev, userMsg])
    setInput('')
    setSending(true)
    try {
      const result = await askFolderQuestion(projectId, folderId, question, history)
      setMessages((prev) => [
        ...prev,
        {
          id: messageId++,
          role: 'assistant',
          content: result.answer,
          sources: result.sources,
          time: nowLabel(),
        },
      ])
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: messageId++,
          role: 'assistant',
          content: err instanceof Error ? err.message : 'Something went wrong. Please try again.',
          error: true,
          time: nowLabel(),
        },
      ])
    } finally {
      setSending(false)
    }
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault()
      void send(input)
    }
    if (event.key === 'Escape') setOpen(false)
  }

  function clearChat() {
    setMessages([])
    conversations.delete(convoKey)
  }

  return createPortal(
    <>
      <div
        className={`fcb-panel${open ? ' open' : ''}`}
        role="dialog"
        aria-label={`AI assistant for ${folderName}`}
        aria-hidden={!open}
      >
        <header className="fcb-head">
          <div className="fcb-head-avatar">
            <SparkleIcon />
            <span className="fcb-online" aria-hidden />
          </div>
          <div className="fcb-head-text">
            <strong>SmartDoc Assistant</strong>
            <span title={folderName}>Answering from “{folderName}”</span>
          </div>
          <div className="fcb-head-actions">
            {messages.length > 0 ? (
              <button type="button" className="fcb-head-btn" title="New chat" aria-label="New chat" onClick={clearChat}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
                  <path d="M20 12a8 8 0 1 1-2.34-5.66L20 8.5" strokeLinecap="round" strokeLinejoin="round" />
                  <path d="M20 4v4.5h-4.5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
            ) : null}
            <button type="button" className="fcb-head-btn" title="Minimize" aria-label="Minimize chat" onClick={() => setOpen(false)}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
                <path d="m6 9 6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
          </div>
        </header>

        <div className="fcb-body" ref={scrollRef}>
          {messages.length === 0 ? (
            <div className="fcb-welcome">
              <div className="fcb-welcome-icon">
                <SparkleIcon />
              </div>
              <h3>Ask about your documents</h3>
              <p>
                I answer only from the files in <strong>{folderName}</strong>, and I'll tell you which
                document each answer comes from.
              </p>
              <div className="fcb-suggestions">
                {SUGGESTIONS.map((s) => (
                  <button key={s} type="button" className="fcb-suggestion" onClick={() => void send(s)}>
                    {s}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((m) => (
              <div key={m.id} className={`fcb-row ${m.role}`}>
                {m.role === 'assistant' ? (
                  <div className="fcb-avatar">
                    <SparkleIcon />
                  </div>
                ) : null}
                <div className="fcb-bubble-wrap">
                  <div className={`fcb-bubble${m.error ? ' error' : ''}`}>
                    {m.role === 'assistant' && !m.error ? renderMarkdown(m.content) : m.content}
                  </div>
                  {m.sources && m.sources.length > 0 ? (
                    <div className="fcb-sources">
                      <span className="fcb-sources-label">Sources</span>
                      {m.sources.map((s) => (
                        <span key={s.file_id} className="fcb-source" title={s.file_name}>
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden>
                            <path d="M14 3.5H7a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8.5l-5-5Z" strokeLinejoin="round" />
                            <path d="M14 3.5v5h5" strokeLinejoin="round" />
                          </svg>
                          {s.file_name}
                        </span>
                      ))}
                    </div>
                  ) : null}
                  <span className="fcb-time">{m.time}</span>
                </div>
              </div>
            ))
          )}

          {sending ? (
            <div className="fcb-row assistant">
              <div className="fcb-avatar">
                <SparkleIcon />
              </div>
              <div className="fcb-bubble fcb-typing" aria-label="Assistant is typing">
                <span />
                <span />
                <span />
              </div>
            </div>
          ) : null}
        </div>

        <form
          className="fcb-composer"
          onSubmit={(e) => {
            e.preventDefault()
            void send(input)
          }}
        >
          <textarea
            ref={inputRef}
            rows={1}
            value={input}
            placeholder="Ask a question about these documents…"
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={onKeyDown}
            disabled={sending}
            maxLength={2000}
          />
          <button type="submit" className="fcb-send" disabled={!input.trim() || sending} aria-label="Send message">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
              <path d="M5 12h13M13 6l6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        </form>
        <p className="fcb-disclaimer">AI answers can be wrong. Check important details in the source document.</p>
      </div>

      <button
        type="button"
        className={`fcb-launcher${open ? ' open' : ''}`}
        aria-label={open ? 'Close AI assistant' : 'Open AI assistant'}
        title={open ? 'Close assistant' : 'Ask AI about this folder'}
        onClick={() => setOpen((v) => !v)}
      >
        <span className="fcb-launcher-icon chat">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden>
            <path
              d="M20 12.5a7.5 7.5 0 0 1-11.2 6.5L4 20l1.1-4.3A7.5 7.5 0 1 1 20 12.5Z"
              strokeLinejoin="round"
            />
            <path d="M9 11.5h.01M12.5 11.5h.01M16 11.5h.01" strokeLinecap="round" strokeWidth="2.6" />
          </svg>
        </span>
        <span className="fcb-launcher-icon close">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden>
            <path d="M6 6l12 12M18 6 6 18" strokeLinecap="round" />
          </svg>
        </span>
      </button>
    </>,
    document.body,
  )
}
