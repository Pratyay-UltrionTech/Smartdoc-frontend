import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate, useParams } from 'react-router-dom'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { getCompanyUsage, type CompanyUsage, type UsageSlice } from '../api/companies'

type ResourceKey = 'ai' | 'mongodb' | 'blob_storage' | 'vector_search' | 'ocr'
type ValueKind = 'usd' | 'bytes' | 'tokens' | 'pages' | 'chunks'
type Preset = '7d' | '30d' | '90d' | 'all' | 'custom'

const PIE_COLORS = ['#6366f1', '#10b981', '#f59e0b', '#0ea5e9', '#ec4899', '#8b5cf6', '#14b8a6', '#f97316', '#94a3b8']

function formatBytes(bytes: number): string {
  if (!bytes || bytes < 1024) return `${bytes || 0} B`
  if (bytes < 1024 ** 2) return `${(bytes / 1024).toFixed(1)} KB`
  if (bytes < 1024 ** 3) return `${(bytes / 1024 ** 2).toFixed(2)} MB`
  return `${(bytes / 1024 ** 3).toFixed(2)} GB`
}

function formatUsd(value: number): string {
  if (!value) return '$0.00'
  if (value < 0.01) return `$${value.toFixed(4)}`
  return `$${value.toFixed(2)}`
}

function formatCompact(value: number): string {
  return new Intl.NumberFormat(undefined, { notation: 'compact', maximumFractionDigits: 1 }).format(value || 0)
}

function formatValue(value: number, kind: ValueKind): string {
  if (kind === 'usd') return formatUsd(value)
  if (kind === 'bytes') return formatBytes(value)
  if (kind === 'pages') return `${formatCompact(value)} pages`
  if (kind === 'chunks') return `${formatCompact(value)} chunks`
  return `${formatCompact(value)} tokens`
}

function toInputDate(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

function presetRange(preset: Preset): { start: string; end: string } {
  if (preset === 'all' || preset === 'custom') return { start: '', end: '' }
  const days = preset === '7d' ? 7 : preset === '30d' ? 30 : 90
  const end = new Date()
  const start = new Date()
  start.setDate(end.getDate() - (days - 1))
  return { start: toInputDate(start), end: toInputDate(end) }
}

function formatAxisDate(value: string, granularity: 'day' | 'month'): string {
  const parts = value.split('-').map(Number)
  const date = granularity === 'month' ? new Date(parts[0], parts[1] - 1, 1) : new Date(parts[0], parts[1] - 1, parts[2])
  return date.toLocaleDateString(undefined, granularity === 'month' ? { month: 'short', year: '2-digit' } : { month: 'short', day: 'numeric' })
}

type ResourceMeta = {
  key: ResourceKey
  label: string
  color: string
  icon: ReactNode
}

const RESOURCES: ResourceMeta[] = [
  {
    key: 'ai',
    label: 'AI Models',
    color: '#6366f1',
    icon: <path d="M12 3l1.9 4.6L18.5 9.5l-4.6 1.9L12 16l-1.9-4.6L5.5 9.5l4.6-1.9L12 3zM19 15l.9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9L19 15z" />,
  },
  {
    key: 'mongodb',
    label: 'MongoDB',
    color: '#10b981',
    icon: (
      <>
        <ellipse cx="12" cy="5.5" rx="7" ry="2.5" />
        <path d="M5 5.5v13c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5v-13M5 12c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5" />
      </>
    ),
  },
  {
    key: 'blob_storage',
    label: 'Blob Storage',
    color: '#f59e0b',
    icon: <path d="M3 7.5A2.5 2.5 0 015.5 5H10l2 2h6.5A2.5 2.5 0 0121 9.5v8a2.5 2.5 0 01-2.5 2.5h-13A2.5 2.5 0 013 17.5v-10z" />,
  },
  {
    key: 'vector_search',
    label: 'Vector Search',
    color: '#0ea5e9',
    icon: (
      <>
        <circle cx="11" cy="11" r="6.5" />
        <path d="M20 20l-4.2-4.2" />
      </>
    ),
  },
  {
    key: 'ocr',
    label: 'OCR',
    color: '#ec4899',
    icon: (
      <>
        <path d="M4 8V5.5A1.5 1.5 0 015.5 4H8M16 4h2.5A1.5 1.5 0 0120 5.5V8M20 16v2.5a1.5 1.5 0 01-1.5 1.5H16M8 20H5.5A1.5 1.5 0 014 18.5V16" />
        <path d="M8 10h8M8 14h5" />
      </>
    ),
  },
]

function resourceMetric(usage: CompanyUsage, key: ResourceKey): string {
  const r = usage.resources
  if (key === 'ai') return `${formatCompact(r.ai.total_tokens)} tokens`
  if (key === 'mongodb') return formatBytes(r.mongodb.size_bytes)
  if (key === 'blob_storage') return formatBytes(r.blob_storage.size_bytes)
  if (key === 'vector_search') return `${formatCompact(r.vector_search.indexed_chunks)} chunks`
  return `${formatCompact(r.ocr.pages)} pages`
}

type PieView = { title: string; kind: ValueKind; data: UsageSlice[] }

function resourcePies(usage: CompanyUsage, key: ResourceKey): PieView[] {
  const r = usage.resources
  if (key === 'ai') {
    return [
      { title: 'By feature', kind: 'tokens', data: r.ai.breakdown },
      { title: 'By folder', kind: 'tokens', data: r.ai.secondary },
    ]
  }
  if (key === 'mongodb') return [{ title: 'By collection', kind: 'bytes', data: r.mongodb.breakdown }]
  if (key === 'blob_storage') {
    return [
      { title: 'By file type', kind: 'bytes', data: r.blob_storage.breakdown },
      { title: 'By folder', kind: 'bytes', data: r.blob_storage.secondary },
    ]
  }
  if (key === 'vector_search') {
    return [
      { title: 'Cost split', kind: 'usd', data: r.vector_search.breakdown },
      { title: 'Chunks by folder', kind: 'chunks', data: r.vector_search.secondary },
    ]
  }
  return [{ title: 'Pages by folder', kind: 'pages', data: r.ocr.breakdown }]
}

function resourceStats(usage: CompanyUsage, key: ResourceKey): Array<[string, string]> {
  const r = usage.resources
  if (key === 'ai') {
    return [
      ['Cost', formatUsd(r.ai.cost_usd)],
      ['Tokens', formatCompact(r.ai.total_tokens)],
      ['Calls', formatCompact(usage.ai_tokens.extraction.calls + usage.ai_tokens.chatbot.calls)],
    ]
  }
  if (key === 'mongodb') {
    return [
      ['Cost', formatUsd(r.mongodb.cost_usd)],
      ['Size', formatBytes(r.mongodb.size_bytes)],
      ['Documents', formatCompact(r.mongodb.documents)],
    ]
  }
  if (key === 'blob_storage') {
    return [
      ['Cost', formatUsd(r.blob_storage.cost_usd)],
      ['Size', formatBytes(r.blob_storage.size_bytes)],
      ['Files', formatCompact(r.blob_storage.files)],
    ]
  }
  if (key === 'vector_search') {
    return [
      ['Cost', formatUsd(r.vector_search.cost_usd)],
      ['Chunks', formatCompact(r.vector_search.indexed_chunks)],
      ['Queries', formatCompact(r.vector_search.queries)],
    ]
  }
  return [
    ['Cost', formatUsd(r.ocr.cost_usd)],
    ['Pages', formatCompact(r.ocr.pages)],
    ['Runs', formatCompact(r.ocr.calls)],
  ]
}

function Icon({ children, size = 18 }: { children: ReactNode; size?: number }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      {children}
    </svg>
  )
}

function EmptyChart({ label = 'No usage in this period' }: { label?: string }) {
  return (
    <div className="usage-empty">
      <Icon size={26}>
        <path d="M4 19h16M7 16V10M12 16V6M17 16v-3" />
      </Icon>
      <span>{label}</span>
    </div>
  )
}

function ResourcePieModal({
  usage,
  resource,
  onClose,
}: {
  usage: CompanyUsage
  resource: ResourceMeta
  onClose: () => void
}) {
  const pies = resourcePies(usage, resource.key)
  const [tab, setTab] = useState(0)
  const view = pies[Math.min(tab, pies.length - 1)]
  const data = view.data.filter((slice) => slice.value > 0)
  const total = data.reduce((sum, slice) => sum + slice.value, 0)

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return createPortal(
    <div className="usage-modal-backdrop" onMouseDown={onClose}>
      <div className="usage-modal" role="dialog" aria-modal="true" onMouseDown={(e) => e.stopPropagation()}>
        <div className="usage-modal-head">
          <span className="usage-res-icon" style={{ color: resource.color, background: `${resource.color}1a` }}>
            <Icon>{resource.icon}</Icon>
          </span>
          <h3>{resource.label}</h3>
          <button type="button" className="usage-icon-btn" onClick={onClose} aria-label="Close">
            <Icon>
              <path d="M6 6l12 12M18 6L6 18" />
            </Icon>
          </button>
        </div>

        <div className="usage-modal-stats">
          {resourceStats(usage, resource.key).map(([label, value]) => (
            <div key={label}>
              <strong>{value}</strong>
              <span>{label}</span>
            </div>
          ))}
        </div>

        {pies.length > 1 ? (
          <div className="usage-seg">
            {pies.map((p, idx) => (
              <button
                key={p.title}
                type="button"
                className={idx === tab ? 'active' : ''}
                onClick={() => setTab(idx)}
              >
                {p.title}
              </button>
            ))}
          </div>
        ) : null}

        {data.length === 0 ? (
          <EmptyChart />
        ) : (
          <div className="usage-pie-wrap">
            <div className="usage-pie-chart">
              <ResponsiveContainer width="100%" height={220}>
                <PieChart>
                  <Pie
                    data={data}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={62}
                    outerRadius={96}
                    paddingAngle={data.length > 1 ? 2 : 0}
                    stroke="none"
                  >
                    {data.map((slice, idx) => (
                      <Cell key={slice.name} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(value) => formatValue(Number(value), view.kind)} />
                </PieChart>
              </ResponsiveContainer>
              <div className="usage-pie-center">
                <strong>{formatValue(total, view.kind)}</strong>
                <span>Total</span>
              </div>
            </div>
            <ul className="usage-pie-legend">
              {data.map((slice, idx) => (
                <li key={slice.name}>
                  <i style={{ background: PIE_COLORS[idx % PIE_COLORS.length] }} />
                  <span className="usage-legend-name">{slice.name}</span>
                  <span className="usage-legend-pct">{total ? Math.round((slice.value / total) * 100) : 0}%</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>,
    document.body,
  )
}

export default function CompanyUsagePage() {
  const { companyId = '' } = useParams()
  const navigate = useNavigate()
  const [usage, setUsage] = useState<CompanyUsage | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [preset, setPreset] = useState<Preset>('30d')
  const [range, setRange] = useState(() => presetRange('30d'))
  const [trendMode, setTrendMode] = useState<'cost' | 'tokens'>('cost')
  const [openResource, setOpenResource] = useState<ResourceMeta | null>(null)

  const refresh = useCallback(async () => {
    if (!companyId) return
    if (range.start && range.end && range.end < range.start) {
      setError('End date must be on or after the start date.')
      return
    }
    setLoading(true)
    setError('')
    try {
      setUsage(await getCompanyUsage(companyId, range))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load usage data.')
    } finally {
      setLoading(false)
    }
  }, [companyId, range])

  useEffect(() => {
    void refresh()
  }, [refresh])

  const choosePreset = (next: Preset) => {
    setPreset(next)
    if (next !== 'custom') setRange(presetRange(next))
  }

  const costByResource = useMemo(() => {
    if (!usage) return []
    const r = usage.resources
    const values: Record<ResourceKey, number> = {
      ai: r.ai.cost_usd,
      mongodb: r.mongodb.cost_usd,
      blob_storage: r.blob_storage.cost_usd,
      vector_search: r.vector_search.cost_usd,
      ocr: r.ocr.cost_usd,
    }
    return RESOURCES.map((res) => ({ name: res.label, value: values[res.key], color: res.color }))
  }, [usage])

  const tokensByFeature = useMemo(() => {
    if (!usage) return []
    const rows: Array<[string, { prompt_tokens: number; completion_tokens: number; total_tokens: number }]> = [
      ['Extraction', usage.ai_tokens.extraction],
      ['Chatbot', usage.ai_tokens.chatbot],
      ['Embeddings', usage.ai_tokens.embeddings],
    ]
    return rows.map(([name, b]) => ({
      name,
      input: Math.max(b.total_tokens - b.completion_tokens, 0),
      output: b.completion_tokens,
    }))
  }, [usage])

  const granularity = usage?.range.granularity ?? 'day'
  const hasCost = costByResource.some((row) => row.value > 0)
  const hasTokens = tokensByFeature.some((row) => row.input + row.output > 0)
  const hasTrend = (usage?.timeline ?? []).some((row) =>
    trendMode === 'cost'
      ? row.ai_cost + row.ocr_cost + row.search_cost > 0
      : row.extraction_tokens + row.chat_tokens + row.embedding_tokens > 0,
  )

  const kpis = usage
    ? [
        { label: 'Total cost', value: formatUsd(usage.summary.total_estimated_cost_usd), accent: '#0f766e' },
        { label: 'AI tokens', value: formatCompact(usage.summary.total_ai_tokens), accent: '#6366f1' },
        { label: 'Storage', value: formatBytes(usage.summary.blob_bytes + usage.summary.mongo_bytes), accent: '#f59e0b' },
        { label: 'Indexed chunks', value: formatCompact(usage.summary.indexed_chunks), accent: '#0ea5e9' },
      ]
    : []

  return (
    <div className="usage-page">
      <div className="usage-toolbar">
        <div className="usage-toolbar-left">
          <button
            type="button"
            className="usage-icon-btn"
            onClick={() => navigate('/admin/companies/new')}
            aria-label="Back to Manage Company"
            title="Back"
          >
            <Icon>
              <path d="M15 18l-6-6 6-6" />
            </Icon>
          </button>
          <h2 className="usage-company">{usage?.company_name || 'Company'}</h2>
        </div>

        <div className="usage-toolbar-right">
          <div className="usage-seg">
            {(['7d', '30d', '90d', 'all', 'custom'] as Preset[]).map((p) => (
              <button
                key={p}
                type="button"
                className={preset === p ? 'active' : ''}
                onClick={() => choosePreset(p)}
              >
                {p === 'all' ? 'All' : p === 'custom' ? 'Custom' : p.toUpperCase()}
              </button>
            ))}
          </div>
          {preset === 'custom' ? (
            <div className="usage-date-range">
              <input
                type="date"
                value={range.start}
                max={range.end || undefined}
                onChange={(e) => setRange((prev) => ({ ...prev, start: e.target.value }))}
              />
              <span>→</span>
              <input
                type="date"
                value={range.end}
                min={range.start || undefined}
                onChange={(e) => setRange((prev) => ({ ...prev, end: e.target.value }))}
              />
            </div>
          ) : null}
          <button
            type="button"
            className="usage-icon-btn"
            onClick={() => void refresh()}
            disabled={loading}
            aria-label="Refresh"
            title="Refresh"
          >
            <span className={loading ? 'usage-spin' : ''} style={{ display: 'inline-flex' }}>
              <Icon>
                <path d="M20 12a8 8 0 11-2.34-5.66M20 4v4h-4" />
              </Icon>
            </span>
          </button>
        </div>
      </div>

      {error ? <p className="form-error">{error}</p> : null}

      {!usage && loading ? (
        <div className="usage-loading">Loading usage…</div>
      ) : usage ? (
        <div className={`usage-body${loading ? ' is-loading' : ''}`}>
          <div className="usage-kpis">
            {kpis.map((kpi) => (
              <div key={kpi.label} className="usage-kpi" style={{ ['--kpi' as string]: kpi.accent }}>
                <span>{kpi.label}</span>
                <strong>{kpi.value}</strong>
              </div>
            ))}
          </div>

          <div className="usage-resources">
            {RESOURCES.map((res) => {
              const cost = costByResource.find((row) => row.name === res.label)?.value ?? 0
              return (
                <button
                  key={res.key}
                  type="button"
                  className="usage-res"
                  onClick={() => setOpenResource(res)}
                  style={{ ['--res' as string]: res.color }}
                >
                  <span className="usage-res-icon" style={{ color: res.color, background: `${res.color}1a` }}>
                    <Icon>{res.icon}</Icon>
                  </span>
                  <span className="usage-res-text">
                    <span className="usage-res-name">{res.label}</span>
                    <strong>{formatUsd(cost)}</strong>
                    <span className="usage-res-metric">{resourceMetric(usage, res.key)}</span>
                  </span>
                  <span className="usage-res-chevron">
                    <Icon size={16}>
                      <path d="M9 6l6 6-6 6" />
                    </Icon>
                  </span>
                </button>
              )
            })}
          </div>

          <div className="usage-grid">
            <section className="usage-card">
              <header>
                <h3>Cost by resource</h3>
              </header>
              {hasCost ? (
                <ResponsiveContainer width="100%" height={240}>
                  <BarChart data={costByResource} layout="vertical" margin={{ left: 8, right: 24 }}>
                    <CartesianGrid horizontal={false} stroke="#eef2f6" />
                    <XAxis type="number" tickFormatter={(v) => formatUsd(Number(v))} tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                    <YAxis type="category" dataKey="name" width={100} tick={{ fontSize: 12, fill: '#475569' }} axisLine={false} tickLine={false} />
                    <Tooltip cursor={{ fill: '#f1f5f9' }} formatter={(value) => [formatUsd(Number(value)), 'Cost']} />
                    <Bar dataKey="value" radius={[0, 6, 6, 0]} barSize={18}>
                      {costByResource.map((row) => (
                        <Cell key={row.name} fill={row.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <EmptyChart />
              )}
            </section>

            <section className="usage-card">
              <header>
                <h3>AI tokens by feature</h3>
              </header>
              {hasTokens ? (
                <ResponsiveContainer width="100%" height={240}>
                  <BarChart data={tokensByFeature} margin={{ top: 8, right: 8 }}>
                    <CartesianGrid vertical={false} stroke="#eef2f6" />
                    <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#475569' }} axisLine={false} tickLine={false} />
                    <YAxis tickFormatter={(v) => formatCompact(Number(v))} tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} width={44} />
                    <Tooltip cursor={{ fill: '#f1f5f9' }} formatter={(value) => formatCompact(Number(value))} />
                    <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12 }} />
                    <Bar dataKey="input" name="Input" stackId="t" fill="#6366f1" barSize={36} />
                    <Bar dataKey="output" name="Output" stackId="t" fill="#a5b4fc" radius={[6, 6, 0, 0]} barSize={36} />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <EmptyChart />
              )}
            </section>

            <section className="usage-card usage-card-wide">
              <header>
                <h3>{granularity === 'month' ? 'Monthly' : 'Daily'} trend</h3>
                <div className="usage-seg small">
                  <button type="button" className={trendMode === 'cost' ? 'active' : ''} onClick={() => setTrendMode('cost')}>
                    Cost
                  </button>
                  <button type="button" className={trendMode === 'tokens' ? 'active' : ''} onClick={() => setTrendMode('tokens')}>
                    Tokens
                  </button>
                </div>
              </header>
              {hasTrend ? (
                <ResponsiveContainer width="100%" height={260}>
                  <BarChart data={usage.timeline} margin={{ top: 8, right: 8 }}>
                    <CartesianGrid vertical={false} stroke="#eef2f6" />
                    <XAxis
                      dataKey="date"
                      tickFormatter={(v) => formatAxisDate(String(v), granularity)}
                      tick={{ fontSize: 11, fill: '#94a3b8' }}
                      axisLine={false}
                      tickLine={false}
                      minTickGap={16}
                    />
                    <YAxis
                      tickFormatter={(v) => (trendMode === 'cost' ? formatUsd(Number(v)) : formatCompact(Number(v)))}
                      tick={{ fontSize: 11, fill: '#94a3b8' }}
                      axisLine={false}
                      tickLine={false}
                      width={56}
                    />
                    <Tooltip
                      cursor={{ fill: '#f1f5f9' }}
                      labelFormatter={(v) => formatAxisDate(String(v), granularity)}
                      formatter={(value) => (trendMode === 'cost' ? formatUsd(Number(value)) : formatCompact(Number(value)))}
                    />
                    <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12 }} />
                    {trendMode === 'cost' ? (
                      <>
                        <Bar dataKey="ai_cost" name="AI" stackId="c" fill="#6366f1" />
                        <Bar dataKey="ocr_cost" name="OCR" stackId="c" fill="#ec4899" />
                        <Bar dataKey="search_cost" name="Search" stackId="c" fill="#0ea5e9" radius={[4, 4, 0, 0]} />
                      </>
                    ) : (
                      <>
                        <Bar dataKey="extraction_tokens" name="Extraction" stackId="t" fill="#6366f1" />
                        <Bar dataKey="chat_tokens" name="Chatbot" stackId="t" fill="#10b981" />
                        <Bar dataKey="embedding_tokens" name="Embeddings" stackId="t" fill="#f59e0b" radius={[4, 4, 0, 0]} />
                      </>
                    )}
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <EmptyChart />
              )}
            </section>
          </div>

          <p className="usage-footnote">Estimated at Azure list prices. Storage and database figures are monthly run-rates.</p>
        </div>
      ) : null}

      {usage && openResource ? (
        <ResourcePieModal usage={usage} resource={openResource} onClose={() => setOpenResource(null)} />
      ) : null}
    </div>
  )
}
