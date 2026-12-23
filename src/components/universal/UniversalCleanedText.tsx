type CleanedTextProps = {
  rawText: string | null | undefined
  cleanedText: string | null | undefined
}

export default function UniversalCleanedText({ rawText, cleanedText }: CleanedTextProps) {
  const raw = rawText || 'No OCR text available.'
  const cleaned = cleanedText || raw

  return (
    <section className="udi-cleaned udi-panel-animate" aria-labelledby="udi-cleaned-title">
      <div className="udi-section-head">
        <h3 id="udi-cleaned-title">AI Cleaned Text</h3>
        <p>Original OCR → AI correction → readable text for extraction and review.</p>
      </div>

      <div className="udi-cleaned-flow" aria-hidden>
        <span>Original OCR</span>
        <span className="udi-cleaned-arrow">↓</span>
        <span>AI Correction</span>
        <span className="udi-cleaned-arrow">↓</span>
        <span>Readable Text</span>
      </div>

      <div className="udi-cleaned-grid">
        <article>
          <header>Raw OCR</header>
          <pre>{raw}</pre>
        </article>
        <article className="udi-cleaned-good">
          <header>AI Cleaned Version</header>
          <pre>{cleaned}</pre>
        </article>
      </div>
    </section>
  )
}
