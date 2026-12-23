import type { ProcessingStage } from '../../hooks/useUniversalDocument'

const STAGES: Array<{ id: ProcessingStage; label: string }> = [
  { id: 'uploading', label: 'Uploading' },
  { id: 'quality', label: 'Quality Analysis' },
  { id: 'ocr', label: 'OCR Extraction' },
  { id: 'clean', label: 'AI Text Cleanup' },
  { id: 'classify', label: 'Document Classification' },
  { id: 'analyze', label: 'AI Analysis' },
  { id: 'structure', label: 'Structured Data Generation' },
]

type ProcessingWorkflowProps = {
  stage: ProcessingStage
  fileName: string
}

export default function UniversalProcessingWorkflow({ stage, fileName }: ProcessingWorkflowProps) {
  const activeIndex = STAGES.findIndex((item) => item.id === stage)

  return (
    <section className="udi-workflow udi-panel-animate" aria-live="polite" aria-busy="true">
      <div className="udi-workflow-head">
        <div className="udi-spinner" aria-hidden />
        <div>
          <h3>Processing document</h3>
          <p>
            Analyzing <strong>{fileName}</strong> with quality checks, OCR, handwriting intelligence,
            and Azure OpenAI…
          </p>
        </div>
      </div>

      <ol className="udi-workflow-steps">
        {STAGES.map((item, index) => {
          const state =
            index < activeIndex ? 'done' : index === activeIndex ? 'active' : 'pending'
          return (
            <li key={item.id} className={`udi-workflow-step udi-workflow-step-${state}`}>
              <span className="udi-workflow-dot" aria-hidden>
                {state === 'done' ? '✓' : index + 1}
              </span>
              <span className="udi-workflow-label">{item.label}</span>
              {state === 'active' ? <span className="udi-workflow-pulse" /> : null}
            </li>
          )
        })}
      </ol>
    </section>
  )
}
