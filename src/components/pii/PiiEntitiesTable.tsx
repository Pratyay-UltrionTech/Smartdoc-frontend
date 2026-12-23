import { confidencePercent, type PiiEntity } from '../../api/pii'

type PiiEntitiesTableProps = {
  entities: PiiEntity[]
}

export default function PiiEntitiesTable({ entities }: PiiEntitiesTableProps) {
  if (!entities.length) {
    return (
      <div className="pii-empty-entities">
        <p>No PII or PHI entities were detected in this document.</p>
      </div>
    )
  }

  return (
    <div className="pii-table-wrap">
      <table className="pii-table">
        <thead>
          <tr>
            <th scope="col">Type</th>
            <th scope="col">Value</th>
            <th scope="col">Confidence</th>
          </tr>
        </thead>
        <tbody>
          {entities.map((entity, index) => (
            <tr key={`${entity.entity_type}-${entity.start}-${entity.end}-${index}`}>
              <td>
                <span className="pii-entity-type">{entity.entity_type}</span>
              </td>
              <td className="pii-entity-value">{entity.text}</td>
              <td>
                <span
                  className={`pii-confidence ${
                    entity.confidence >= 0.8
                      ? 'high'
                      : entity.confidence >= 0.5
                        ? 'medium'
                        : 'low'
                  }`}
                >
                  {confidencePercent(entity.confidence)}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
