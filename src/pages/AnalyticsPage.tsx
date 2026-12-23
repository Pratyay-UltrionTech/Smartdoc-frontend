import { useEffect, useMemo, useState } from 'react'
import {
  ANALYTICS_CONF_COLUMNS,
  fetchAnalyticsPdfDetails,
  fetchAnalyticsSummary,
  fetchAnalyticsTrends,
  type AnalyticsFilter,
  type AnalyticsPdfRow,
  type AnalyticsSummary,
  type AnalyticsTrendPoint,
} from '../api/analytics'
import { EXTRACTABLE_FIELDS } from '../api/documentIntelligence'
import {
  fetchUdiActivity,
  fetchUdiBanking,
  fetchUdiConfidence,
  fetchUdiDocumentTypes,
  fetchUdiEntities,
  fetchUdiHandwritten,
  fetchUdiOverview,
  fetchUdiProcessing,
  fetchUdiQuality,
  logUdiActivity,
  UDI_DOCUMENT_TYPE_OPTIONS,
  type UdiActivity,
  type UdiAnalyticsFilters,
  type UdiAnalyticsPeriod,
  type UdiBanking,
  type UdiConfidence,
  type UdiEntities,
  type UdiHandwritten,
  type UdiOverview,
  type UdiProcessing,
  type UdiQuality,
  type UdiTypeBreakdown,
} from '../api/universalAnalytics'
import UniversalAnalyticsDashboard from '../components/analytics/UniversalAnalyticsDashboard'
import { exportUniversalAnalytics } from '../components/analytics/exportUniversalAnalytics'

const FILTERS: Array<{ id: AnalyticsFilter; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'day', label: 'Today' },
  { id: 'week', label: 'Past 7 Days' },
  { id: 'month', label: 'This Month' },
]

const UDI_PERIODS: Array<{ id: UdiAnalyticsPeriod; label: string }> = [
  { id: 'today', label: 'Today' },
  { id: '7d', label: 'Last 7 Days' },
  { id: '30d', label: 'Last 30 Days' },
  { id: '90d', label: 'Last 90 Days' },
  { id: 'custom', label: 'Custom Range' },
]

type AnalyticsTab = 'document-intelligence' | 'universal'

function BarChart({
  items,
  emptyLabel,
}: {
  items: Array<{ label: string; value: number }>
  emptyLabel: string
}) {
  if (!items.length) {
    return <div className="an-empty-chart">{emptyLabel}</div>
  }

  const max = Math.max(...items.map((item) => item.value), 1)

  return (
    <div className="an-bars">
      {items.map((item) => (
        <div key={item.label} className="an-bar-row">
          <div className="an-bar-label" title={item.label}>
            {item.label}
          </div>
          <div className="an-bar-track">
            <div
              className="an-bar-fill"
              style={{ width: `${Math.max(4, (item.value / max) * 100)}%` }}
            />
          </div>
          <div className="an-bar-value">{item.value.toFixed(1)}%</div>
        </div>
      ))}
    </div>
  )
}

function DocumentIntelligenceAnalytics() {
  const [filter, setFilter] = useState<AnalyticsFilter>('all')
  const [summary, setSummary] = useState<AnalyticsSummary | null>(null)
  const [trend, setTrend] = useState<AnalyticsTrendPoint[]>([])
  const [pdfs, setPdfs] = useState<AnalyticsPdfRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false

    async function load() {
      setLoading(true)
      setError('')
      try {
        const [nextSummary, nextTrend, nextPdfs] = await Promise.all([
          fetchAnalyticsSummary(filter),
          fetchAnalyticsTrends(filter),
          fetchAnalyticsPdfDetails(),
        ])
        if (cancelled) return
        setSummary(nextSummary)
        setTrend(nextTrend)
        setPdfs(nextPdfs)
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Failed to load analytics.')
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    void load()
    return () => {
      cancelled = true
    }
  }, [filter])

  const confidenceBars = useMemo(() => {
    const conf = summary?.field_confidences || {}
    return EXTRACTABLE_FIELDS.map((field) => ({
      label: field.label,
      value: Number(conf[field.key] || 0),
    })).filter((item) => item.value > 0)
  }, [summary])

  const trendBars = useMemo(
    () =>
      trend.map((point) => ({
        label: point.date,
        value: point.avg_accuracy,
      })),
    [trend],
  )

  const topReviewLabel =
    summary?.top_review_fields?.length
      ? summary.top_review_fields.map((item) => item.label).join(', ')
      : 'None yet'

  return (
    <>
      <div className="an-toolbar">
        <div>
          <h2 className="an-title">PDF Extraction Analytics</h2>
          <p className="an-sub">Global metrics from saved Document Intelligence reviews.</p>
        </div>
        <div className="an-filters" role="radiogroup" aria-label="Time filter">
          {FILTERS.map((item) => (
            <label key={item.id} className={`an-filter${filter === item.id ? ' active' : ''}`}>
              <input
                type="radio"
                name="analytics-filter"
                checked={filter === item.id}
                onChange={() => setFilter(item.id)}
              />
              {item.label}
            </label>
          ))}
        </div>
      </div>

      {error ? <p className="di-status di-status-error">{error}</p> : null}
      {loading ? <p className="di-status di-status-processing">Loading analytics…</p> : null}

      <div className="an-cards">
        <article className="an-card">
          <span className="an-card-label">PDFs Processed</span>
          <strong className="an-card-value">{summary?.total_pdfs ?? 0}</strong>
          <span className="an-card-note">Saved extractions in selected period</span>
        </article>
        <article className="an-card">
          <span className="an-card-label">Top Review Fields</span>
          <strong className="an-card-value an-card-value-sm">{topReviewLabel}</strong>
          <span className="an-card-note">Most manually corrected fields</span>
        </article>
        <article className="an-card">
          <span className="an-card-label">Lowest Accuracy File</span>
          <strong className="an-card-value an-card-value-sm">
            {summary?.lowest_accuracy_pdf
              ? `${summary.lowest_accuracy_pdf.pdfName} (${summary.lowest_accuracy_pdf.accuracy.toFixed(1)}%)`
              : '—'}
          </strong>
          <span className="an-card-note">Based on correction rate after review</span>
        </article>
      </div>

      <div className="an-charts">
        <section className="an-panel">
          <div className="an-panel-head">
            <h3>Accuracy Trend</h3>
            <p>Daily average of model confidence</p>
          </div>
          <BarChart items={trendBars} emptyLabel="No trend data yet. Save extractions to populate." />
        </section>
        <section className="an-panel">
          <div className="an-panel-head">
            <h3>Field-Wise Confidence</h3>
            <p>Average GPT confidence per field</p>
          </div>
          <BarChart
            items={confidenceBars}
            emptyLabel="No confidence data yet. Save extractions to populate."
          />
        </section>
      </div>

      <section className="an-panel an-table-panel">
        <div className="an-panel-head">
          <h3>Extracted PDFs</h3>
          <p>All saved documents (not limited by the time filter)</p>
        </div>
        <div className="an-table-scroll">
          <table className="an-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Accuracy</th>
                {ANALYTICS_CONF_COLUMNS.map((column) => (
                  <th key={column.key}>{column.label}</th>
                ))}
                <th>Pages</th>
                <th>Words</th>
                <th>Reviews</th>
                <th>Saved</th>
              </tr>
            </thead>
            <tbody>
              {pdfs.length === 0 ? (
                <tr>
                  <td colSpan={9} className="an-table-empty">
                    No saved extractions yet. Extract a document, review fields, then click Save.
                  </td>
                </tr>
              ) : (
                pdfs.map((row) => (
                  <tr key={row.pdf_id}>
                    <td>
                      <div className="an-pdf-name">{row.pdfName}</div>
                    </td>
                    <td>{row.accuracy.toFixed(1)}%</td>
                    {ANALYTICS_CONF_COLUMNS.map((column) => (
                      <td key={column.key}>
                        {Number(row.field_confidences?.[column.key] || 0).toFixed(1)}%
                      </td>
                    ))}
                    <td>{row.pageCount}</td>
                    <td>{row.wordCount}</td>
                    <td>{row.review_count}</td>
                    <td>{row.timestamp}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </>
  )
}

function UniversalIntelligenceAnalytics() {
  const [period, setPeriod] = useState<UdiAnalyticsPeriod>('30d')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [documentType, setDocumentType] = useState('')
  const [loading, setLoading] = useState(true)
  const [exporting, setExporting] = useState(false)
  const [error, setError] = useState('')
  const [overview, setOverview] = useState<UdiOverview | null>(null)
  const [types, setTypes] = useState<UdiTypeBreakdown | null>(null)
  const [confidence, setConfidence] = useState<UdiConfidence | null>(null)
  const [processing, setProcessing] = useState<UdiProcessing | null>(null)
  const [banking, setBanking] = useState<UdiBanking | null>(null)
  const [handwritten, setHandwritten] = useState<UdiHandwritten | null>(null)
  const [entities, setEntities] = useState<UdiEntities | null>(null)
  const [quality, setQuality] = useState<UdiQuality | null>(null)
  const [activity, setActivity] = useState<UdiActivity | null>(null)

  const filters: UdiAnalyticsFilters = useMemo(
    () => ({
      period,
      dateFrom: period === 'custom' ? dateFrom || undefined : undefined,
      dateTo: period === 'custom' ? dateTo || undefined : undefined,
      documentType: documentType || undefined,
    }),
    [period, dateFrom, dateTo, documentType],
  )

  useEffect(() => {
    let cancelled = false

    async function load() {
      if (period === 'custom' && (!dateFrom || !dateTo)) {
        setLoading(false)
        return
      }
      setLoading(true)
      setError('')
      try {
        const [
          nextOverview,
          nextTypes,
          nextConfidence,
          nextProcessing,
          nextBanking,
          nextHandwritten,
          nextEntities,
          nextQuality,
          nextActivity,
        ] = await Promise.all([
          fetchUdiOverview(filters),
          fetchUdiDocumentTypes(filters),
          fetchUdiConfidence(filters),
          fetchUdiProcessing(filters),
          fetchUdiBanking(filters),
          fetchUdiHandwritten(filters),
          fetchUdiEntities(filters),
          fetchUdiQuality(filters),
          fetchUdiActivity(filters),
        ])
        if (cancelled) return
        setOverview(nextOverview)
        setTypes(nextTypes)
        setConfidence(nextConfidence)
        setProcessing(nextProcessing)
        setBanking(nextBanking)
        setHandwritten(nextHandwritten)
        setEntities(nextEntities)
        setQuality(nextQuality)
        setActivity(nextActivity)
        void logUdiActivity('review_opened', 'Review Opened', 'Universal Intelligence Analytics')
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Failed to load universal analytics.')
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    void load()
    return () => {
      cancelled = true
    }
  }, [filters, period, dateFrom, dateTo])

  async function handleExport(format: 'json' | 'csv' | 'excel' | 'pdf') {
    setExporting(true)
    setError('')
    try {
      await exportUniversalAnalytics(filters, format)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Export failed.')
    } finally {
      setExporting(false)
    }
  }

  return (
    <>
      <div className="an-toolbar uan-toolbar">
        <div>
          <h2 className="an-title">Universal Intelligence Analytics</h2>
          <p className="an-sub">
            Executive insights across banking, handwritten, audit, and generic document extractions.
          </p>
        </div>
        <div className="uan-toolbar-actions">
          <div className="an-filters" role="radiogroup" aria-label="Universal analytics period">
            {UDI_PERIODS.map((item) => (
              <label key={item.id} className={`an-filter${period === item.id ? ' active' : ''}`}>
                <input
                  type="radio"
                  name="udi-analytics-period"
                  checked={period === item.id}
                  onChange={() => setPeriod(item.id)}
                />
                {item.label}
              </label>
            ))}
          </div>
          <select
            className="uan-select"
            value={documentType}
            onChange={(event) => setDocumentType(event.target.value)}
            aria-label="Document type filter"
          >
            {UDI_DOCUMENT_TYPE_OPTIONS.map((option) => (
              <option key={option.value || 'all'} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {period === 'custom' ? (
        <div className="uan-custom-range">
          <label>
            From
            <input type="date" value={dateFrom} onChange={(event) => setDateFrom(event.target.value)} />
          </label>
          <label>
            To
            <input type="date" value={dateTo} onChange={(event) => setDateTo(event.target.value)} />
          </label>
        </div>
      ) : null}

      <div className="uan-export-bar">
        <span>Export analytics</span>
        <div>
          <button type="button" className="udi-btn udi-btn-secondary" disabled={exporting} onClick={() => void handleExport('csv')}>
            CSV
          </button>
          <button type="button" className="udi-btn udi-btn-secondary" disabled={exporting} onClick={() => void handleExport('excel')}>
            Excel
          </button>
          <button type="button" className="udi-btn udi-btn-secondary" disabled={exporting} onClick={() => void handleExport('json')}>
            JSON
          </button>
          <button type="button" className="udi-btn udi-btn-primary" disabled={exporting} onClick={() => void handleExport('pdf')}>
            Analytics Summary PDF
          </button>
        </div>
      </div>

      {error ? <p className="di-status di-status-error">{error}</p> : null}

      <UniversalAnalyticsDashboard
        overview={overview}
        types={types}
        confidence={confidence}
        processing={processing}
        banking={banking}
        handwritten={handwritten}
        entities={entities}
        quality={quality}
        activity={activity}
        loading={loading}
      />
    </>
  )
}

export default function AnalyticsPage() {
  const [tab, setTab] = useState<AnalyticsTab>('document-intelligence')

  return (
    <div className="an-page">
      <div className="uan-tabs" role="tablist" aria-label="Analytics modules">
        <button
          type="button"
          role="tab"
          className={`uan-tab${tab === 'document-intelligence' ? ' active' : ''}`}
          aria-selected={tab === 'document-intelligence'}
          onClick={() => setTab('document-intelligence')}
        >
          Document Intelligence Analytics
        </button>
        <button
          type="button"
          role="tab"
          className={`uan-tab${tab === 'universal' ? ' active' : ''}`}
          aria-selected={tab === 'universal'}
          onClick={() => setTab('universal')}
        >
          Universal Intelligence Analytics
        </button>
      </div>

      {tab === 'document-intelligence' ? <DocumentIntelligenceAnalytics /> : null}
      {tab === 'universal' ? <UniversalIntelligenceAnalytics /> : null}
    </div>
  )
}
