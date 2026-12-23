import { useMemo } from 'react'
import type { UniversalUploadResponse } from '../../api/universalDocuments'
import { DOCUMENT_TYPE_LABELS } from '../../api/universalDocuments'

type AiInsightsProps = {
  result: UniversalUploadResponse
}

function stringifyValue(value: unknown): string {
  if (value == null) return '—'
  if (typeof value === 'string') return value
  if (typeof value === 'number' || typeof value === 'boolean') return String(value)
  if (Array.isArray(value)) {
    if (value.every((item) => typeof item === 'string' || typeof item === 'number')) {
      return value.join(', ')
    }
    return `${value.length} items`
  }
  if (typeof value === 'object') return JSON.stringify(value)
  return String(value)
}

function deriveKeyFindings(data: Record<string, unknown>): string[] {
  const findings: string[] = []

  const listKeys = ['findings', 'key_findings', 'insights', 'highlights', 'observations']
  for (const key of listKeys) {
    const value = data[key]
    if (Array.isArray(value)) {
      for (const item of value.slice(0, 6)) {
        if (typeof item === 'string') findings.push(item)
        else if (item && typeof item === 'object') {
          const record = item as Record<string, unknown>
          const text =
            record.finding ||
            record.description ||
            record.summary ||
            record.title ||
            record.text
          if (text) findings.push(stringifyValue(text))
        }
      }
      if (findings.length) return findings
    }
  }

  const preferred = [
    'account_holder',
    'bank_name',
    'account_number',
    'company',
    'auditor',
    'voucher_number',
    'amount',
    'recipient',
    'policy_number',
    'provider_name',
  ]
  for (const key of preferred) {
    if (data[key] != null && data[key] !== '') {
      findings.push(`${key.replaceAll('_', ' ')}: ${stringifyValue(data[key])}`)
    }
  }

  if (findings.length) return findings.slice(0, 6)

  for (const [key, value] of Object.entries(data)) {
    if (value == null || Array.isArray(value) || typeof value === 'object') continue
    findings.push(`${key.replaceAll('_', ' ')}: ${stringifyValue(value)}`)
    if (findings.length >= 6) break
  }

  return findings
}

export default function UniversalAiInsights({ result }: AiInsightsProps) {
  const typeLabel = result.document_type
    ? DOCUMENT_TYPE_LABELS[result.document_type]
    : 'Unknown'

  const keyFindings = useMemo(
    () => deriveKeyFindings(result.structured_data || {}),
    [result.structured_data],
  )

  const summary = useMemo(() => {
    const fieldCount = Object.keys(result.structured_data || {}).length
    const rowCount = result.table_data?.rows?.length ?? 0
    const colCount = result.table_data?.columns?.length ?? 0
    return `Extracted ${fieldCount} top-level fields into a dynamic schema with ${rowCount} table row${rowCount === 1 ? '' : 's'} across ${colCount} column${colCount === 1 ? '' : 's'}.`
  }, [result.structured_data, result.table_data])

  return (
    <section className="udi-insights" aria-labelledby="udi-insights-title">
      <div className="udi-section-head">
        <h3 id="udi-insights-title">AI Insights</h3>
        <p>Classification rationale and high-signal findings from the model.</p>
      </div>

      <div className="udi-insights-grid">
        <article className="udi-insight-card">
          <h4>Document Type</h4>
          <p className="udi-insight-emphasis">{typeLabel}</p>
        </article>

        <article className="udi-insight-card udi-insight-wide">
          <h4>AI Reasoning</h4>
          <p>{result.reasoning || 'No classification reasoning was returned for this document.'}</p>
        </article>

        <article className="udi-insight-card udi-insight-wide">
          <h4>Key Findings</h4>
          {keyFindings.length ? (
            <ul className="udi-finding-list">
              {keyFindings.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          ) : (
            <p>No discrete findings were identified in the structured output.</p>
          )}
        </article>

        <article className="udi-insight-card">
          <h4>Extraction Summary</h4>
          <p>{summary}</p>
        </article>
      </div>
    </section>
  )
}
