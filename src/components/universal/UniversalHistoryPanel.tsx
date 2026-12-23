import {
  DOCUMENT_TYPE_LABELS,
  confidenceTone,
  type UniversalUploadResponse,
} from '../../api/universalDocuments'

type HistoryPanelProps = {
  items: UniversalUploadResponse[]
  loading: boolean
  activeId?: string | null
  onOpen: (id: string) => void
  onRefresh: () => void
}

function formatDate(value?: string | null): string {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleString()
}

export default function UniversalHistoryPanel({
  items,
  loading,
  activeId,
  onOpen,
  onRefresh,
}: HistoryPanelProps) {
  return (
    <section className="udi-history" aria-labelledby="udi-history-title">
      <div className="udi-section-head udi-history-head">
        <div>
          <h3 id="udi-history-title">Recent Extractions</h3>
          <p>Reopen prior Universal Document Intelligence runs from MongoDB.</p>
        </div>
        <button type="button" className="udi-btn udi-btn-ghost" onClick={onRefresh} disabled={loading}>
          {loading ? 'Refreshing…' : 'Refresh'}
        </button>
      </div>

      {loading && !items.length ? (
        <div className="udi-skeleton-list" aria-hidden>
          <div className="udi-skeleton-row" />
          <div className="udi-skeleton-row" />
          <div className="udi-skeleton-row" />
        </div>
      ) : null}

      {!loading && !items.length ? (
        <div className="udi-empty-soft">No extractions yet. Upload a document to build history.</div>
      ) : null}

      <div className="udi-history-list">
        {items.map((item) => {
          const tone = confidenceTone(item.confidence)
          const typeLabel = item.document_type
            ? DOCUMENT_TYPE_LABELS[item.document_type]
            : 'Unknown'
          return (
            <button
              key={item.id}
              type="button"
              className={`udi-history-row${activeId === item.id ? ' active' : ''}`}
              onClick={() => onOpen(item.id)}
            >
              <div>
                <strong>{item.document_name}</strong>
                <span>{typeLabel}</span>
              </div>
              <div className="udi-history-meta">
                <span>{formatDate(item.created_at)}</span>
                <span className={`udi-confidence udi-confidence-${tone}`}>
                  {item.confidence == null ? '—' : `${Math.round(item.confidence)}%`}
                </span>
              </div>
            </button>
          )
        })}
      </div>
    </section>
  )
}
