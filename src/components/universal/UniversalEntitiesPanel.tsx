import type { DetectedEntity } from '../../api/universalDocuments'
import { confidenceTone } from '../../api/universalDocuments'

type EntitiesPanelProps = {
  entities: DetectedEntity[]
}

export default function UniversalEntitiesPanel({ entities }: EntitiesPanelProps) {
  if (!entities.length) {
    return (
      <section className="udi-entities udi-panel-animate">
        <div className="udi-section-head">
          <h3>Detected Entities</h3>
          <p>No named entities were identified in this document.</p>
        </div>
      </section>
    )
  }

  return (
    <section className="udi-entities udi-panel-animate" aria-labelledby="udi-entities-title">
      <div className="udi-section-head">
        <h3 id="udi-entities-title">Detected Entities</h3>
        <p>Names, organizations, dates, amounts, accounts, and contact details.</p>
      </div>

      <div className="udi-entity-table-shell">
        <table className="udi-entity-table">
          <thead>
            <tr>
              <th>Entity</th>
              <th>Type</th>
              <th>Confidence</th>
            </tr>
          </thead>
          <tbody>
            {entities.map((entity, index) => {
              const tone = confidenceTone(entity.confidence)
              return (
                <tr key={`${entity.type}-${entity.text}-${index}`}>
                  <td>{entity.text}</td>
                  <td>
                    <span className="udi-entity-type">{entity.type.replaceAll('_', ' ')}</span>
                  </td>
                  <td>
                    <span className={`udi-confidence udi-confidence-${tone}`}>
                      {Math.round(entity.confidence)}%
                    </span>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </section>
  )
}
