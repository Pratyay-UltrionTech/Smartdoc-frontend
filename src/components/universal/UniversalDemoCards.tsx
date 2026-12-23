const DEMO_CARDS = [
  {
    title: 'Bank Statement',
    blurb: 'Account holder, balances, and transaction grids from PDF or photo statements.',
    tag: 'BANKING',
  },
  {
    title: 'Passbook',
    blurb: 'Scanned passbook pages with OCR cleanup for handwritten ledger lines.',
    tag: 'PASSBOOK',
  },
  {
    title: 'Audit Report',
    blurb: 'Findings, auditor identity, and opinion fields extracted into structured JSON.',
    tag: 'AUDIT',
  },
  {
    title: 'Handwritten Note',
    blurb: 'Mobile captures and messy handwriting with AI cleaned text and entities.',
    tag: 'HANDWRITTEN',
  },
] as const

type DemoCardsProps = {
  onFocusUpload: () => void
}

export default function UniversalDemoCards({ onFocusUpload }: DemoCardsProps) {
  return (
    <section className="udi-demo" aria-labelledby="udi-demo-title">
      <div className="udi-section-head">
        <h2 id="udi-demo-title">Presentation-ready examples</h2>
        <p>Upload one of these document styles to showcase Universal Document Intelligence.</p>
      </div>
      <div className="udi-demo-grid">
        {DEMO_CARDS.map((card) => (
          <button key={card.title} type="button" className="udi-demo-card" onClick={onFocusUpload}>
            <span className="udi-demo-tag">{card.tag}</span>
            <h3>{card.title}</h3>
            <p>{card.blurb}</p>
          </button>
        ))}
      </div>
    </section>
  )
}
