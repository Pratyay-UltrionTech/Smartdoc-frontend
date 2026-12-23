import { formatBatchTimestamp } from '../../api/batch'
import type { TimelineStep } from './batchResultsUtils'

type Props = {
  steps: TimelineStep[]
  compact?: boolean
}

export default function BatchProcessingTimeline({ steps, compact = false }: Props) {
  return (
    <ol
      className={`batch-timeline${compact ? ' compact' : ''}`}
      aria-label="Processing timeline"
    >
      {steps.map((step, index) => (
        <li key={step.id} className={`batch-timeline-step ${step.status}`}>
          <div className="batch-timeline-marker" aria-hidden>
            <span />
            {index < steps.length - 1 ? <i /> : null}
          </div>
          <div className="batch-timeline-content">
            <strong>{step.label}</strong>
            <span>
              {step.timestamp ? formatBatchTimestamp(step.timestamp) : step.status === 'pending' ? 'Pending' : '—'}
            </span>
          </div>
        </li>
      ))}
    </ol>
  )
}
