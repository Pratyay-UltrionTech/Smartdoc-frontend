import type { KeyHighlight } from '../../api/universalDocuments'

type KeyHighlightsProps = {
  highlights: KeyHighlight[]
}

export default function UniversalKeyHighlights({ highlights }: KeyHighlightsProps) {
  if (!highlights.length) return null

  return (
    <section className="udi-highlights udi-panel-animate" aria-labelledby="udi-highlights-title">
      <div className="udi-section-head">
        <h3 id="udi-highlights-title">Key Information</h3>
        <p>Dynamic highlights generated from the extracted schema.</p>
      </div>
      <div className="udi-highlight-grid">
        {highlights.map((item) => (
          <article key={`${item.label}-${item.value}`} className="udi-highlight-card">
            <p>{item.label}</p>
            <strong>{item.value}</strong>
          </article>
        ))}
      </div>
    </section>
  )
}
