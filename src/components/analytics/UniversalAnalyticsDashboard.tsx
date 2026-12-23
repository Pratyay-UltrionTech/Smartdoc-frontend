import type { ReactNode } from 'react'
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import {
  formatMs,
  formatNumber,
  trendLabel,
  type UdiActivity,
  type UdiBanking,
  type UdiConfidence,
  type UdiEntities,
  type UdiHandwritten,
  type UdiOverview,
  type UdiProcessing,
  type UdiQuality,
  type UdiTypeBreakdown,
} from '../../api/universalAnalytics'

const CHART_COLORS = ['#0f766e', '#14b8a6', '#0d5c56', '#5eead4', '#1a2332', '#6b7a8f', '#f59e0b', '#7c3aed']

type KpiProps = {
  label: string
  value: string
  note?: string
  trend?: number | null
}

function KpiCard({ label, value, note, trend }: KpiProps) {
  const trendUp = trend != null && trend >= 0
  return (
    <article className="uan-kpi">
      <span className="uan-kpi-label">{label}</span>
      <strong className="uan-kpi-value">{value}</strong>
      <div className="uan-kpi-footer">
        <span className="uan-kpi-note">{note}</span>
        {trend != null ? (
          <span className={`uan-trend ${trendUp ? 'up' : 'down'}`}>{trendLabel(trend)}</span>
        ) : null}
      </div>
    </article>
  )
}

function Panel({
  title,
  subtitle,
  children,
  wide,
}: {
  title: string
  subtitle?: string
  children: ReactNode
  wide?: boolean
}) {
  return (
    <section className={`uan-panel${wide ? ' wide' : ''}`}>
      <div className="uan-panel-head">
        <h3>{title}</h3>
        {subtitle ? <p>{subtitle}</p> : null}
      </div>
      {children}
    </section>
  )
}

function Empty({ label }: { label: string }) {
  return <div className="uan-empty">{label}</div>
}

function EntityList({ title, items }: { title: string; items: Array<{ text: string; count: number }> }) {
  return (
    <div className="uan-entity-block">
      <h4>{title}</h4>
      {items.length ? (
        <ul>
          {items.map((item) => (
            <li key={`${title}-${item.text}`}>
              <span>{item.text}</span>
              <em>{item.count}</em>
            </li>
          ))}
        </ul>
      ) : (
        <p className="uan-muted">No data</p>
      )}
    </div>
  )
}

type DashboardProps = {
  overview: UdiOverview | null
  types: UdiTypeBreakdown | null
  confidence: UdiConfidence | null
  processing: UdiProcessing | null
  banking: UdiBanking | null
  handwritten: UdiHandwritten | null
  entities: UdiEntities | null
  quality: UdiQuality | null
  activity: UdiActivity | null
  loading: boolean
}

export default function UniversalAnalyticsDashboard({
  overview,
  types,
  confidence,
  processing,
  banking,
  handwritten,
  entities,
  quality,
  activity,
  loading,
}: DashboardProps) {
  if (loading && !overview) {
    return (
      <div className="uan-skeleton-grid" aria-hidden>
        {Array.from({ length: 8 }).map((_, index) => (
          <div key={index} className="uan-skeleton-card" />
        ))}
      </div>
    )
  }

  const typeData = types?.breakdown || []
  const hasData = (overview?.total_documents || 0) > 0

  if (!hasData) {
    return (
      <div className="uan-empty-state">
        <h3>No Universal Document Intelligence data yet</h3>
        <p>
          Upload banking statements, vouchers, audit packs, or handwritten notes in Universal Document
          Intelligence to populate this executive dashboard.
        </p>
      </div>
    )
  }

  return (
    <div className="uan-dashboard">
      <div className="uan-kpi-grid">
        <KpiCard
          label="Total Documents Processed"
          value={formatNumber(overview?.total_documents || 0)}
          note="In selected range"
          trend={overview?.trends.documents}
        />
        <KpiCard label="Documents Today" value={formatNumber(overview?.documents_today || 0)} note="UTC day boundary" />
        <KpiCard
          label="Documents This Week"
          value={formatNumber(overview?.documents_this_week || 0)}
          note="Rolling 7 days"
        />
        <KpiCard
          label="Documents This Month"
          value={formatNumber(overview?.documents_this_month || 0)}
          note="Rolling 30 days"
        />
        <KpiCard
          label="Average Extraction Confidence"
          value={`${(overview?.average_confidence || 0).toFixed(1)}%`}
          note="Across completed runs"
        />
        <KpiCard
          label="Average Processing Time"
          value={formatMs(overview?.average_processing_ms || 0)}
          note="OCR + AI pipeline"
        />
        <KpiCard label="Total Pages Processed" value={formatNumber(overview?.total_pages || 0)} note="Sum of page counts" />
        <KpiCard label="Total Words Extracted" value={formatNumber(overview?.total_words || 0)} note="OCR word volume" />
      </div>

      <div className="uan-grid">
        <Panel title="Document Type Mix" subtitle="Share of classified documents">
          {typeData.length ? (
            <ResponsiveContainer width="100%" height={260}>
              <PieChart>
                <Pie data={typeData} dataKey="count" nameKey="label" innerRadius={55} outerRadius={95} paddingAngle={2}>
                  {typeData.map((entry, index) => (
                    <Cell key={entry.document_type} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <Empty label="No document type data" />
          )}
        </Panel>

        <Panel title="Document Type Volume" subtitle="Counts by category">
          {typeData.length ? (
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={typeData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5eef0" />
                <XAxis dataKey="label" tick={{ fontSize: 11 }} interval={0} angle={-20} textAnchor="end" height={60} />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="count" fill="#0f766e" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <Empty label="No volume data" />
          )}
        </Panel>

        <Panel title="Type Breakdown" subtitle="Percentage share" wide>
          <div className="uan-breakdown">
            {typeData.map((item, index) => (
              <div key={item.document_type} className="uan-breakdown-row">
                <span
                  className="uan-dot"
                  style={{ background: CHART_COLORS[index % CHART_COLORS.length] }}
                />
                <strong>{item.label}</strong>
                <div className="uan-breakdown-track">
                  <div style={{ width: `${Math.max(item.percentage, 2)}%` }} />
                </div>
                <em>
                  {item.count} · {item.percentage}%
                </em>
              </div>
            ))}
          </div>
        </Panel>
      </div>

      <div className="uan-grid">
        <Panel title="Average Confidence by Type">
          {(confidence?.average_by_type || []).length ? (
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={confidence?.average_by_type || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5eef0" />
                <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                <YAxis domain={[0, 100]} />
                <Tooltip />
                <Bar dataKey="average_confidence" fill="#14b8a6" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <Empty label="No confidence averages" />
          )}
        </Panel>

        <Panel title="Confidence Distribution">
          {(confidence?.distribution || []).length ? (
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={confidence?.distribution || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5eef0" />
                <XAxis dataKey="bucket" />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="count" fill="#0d5c56" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <Empty label="No distribution data" />
          )}
        </Panel>

        <Panel title="Confidence Trend" subtitle="Daily average" wide>
          {(confidence?.trend || []).length ? (
            <ResponsiveContainer width="100%" height={260}>
              <AreaChart data={confidence?.trend || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5eef0" />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                <YAxis domain={[0, 100]} />
                <Tooltip />
                <Area
                  type="monotone"
                  dataKey="average_confidence"
                  stroke="#0f766e"
                  fill="rgba(15,118,110,0.18)"
                />
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <Empty label="No confidence trend yet" />
          )}
        </Panel>
      </div>

      <div className="uan-split">
        <Panel title="Highest Confidence Documents">
          <ul className="uan-rank-list">
            {(confidence?.highest || []).map((item) => (
              <li key={`high-${item.id}`}>
                <span>{item.document_name}</span>
                <em>{item.confidence.toFixed(1)}%</em>
              </li>
            ))}
            {!confidence?.highest?.length ? <li className="uan-muted">No documents</li> : null}
          </ul>
        </Panel>
        <Panel title="Lowest Confidence Documents">
          <ul className="uan-rank-list">
            {(confidence?.lowest || []).map((item) => (
              <li key={`low-${item.id}`}>
                <span>{item.document_name}</span>
                <em>{item.confidence.toFixed(1)}%</em>
              </li>
            ))}
            {!confidence?.lowest?.length ? <li className="uan-muted">No documents</li> : null}
          </ul>
        </Panel>
      </div>

      <div className="uan-grid">
        <Panel title="Processing Performance">
          <div className="uan-stat-stack">
            <div>
              <span>Average OCR Time</span>
              <strong>{formatMs(processing?.average_ocr_ms || 0)}</strong>
            </div>
            <div>
              <span>Average AI Processing Time</span>
              <strong>{formatMs(processing?.average_ai_ms || 0)}</strong>
            </div>
            <div>
              <span>Average Total Processing Time</span>
              <strong>{formatMs(processing?.average_total_ms || 0)}</strong>
            </div>
          </div>
        </Panel>
        <Panel title="Processing Volume Trend">
          {(processing?.volume_trend || []).length ? (
            <ResponsiveContainer width="100%" height={220}>
              <LineChart data={processing?.volume_trend || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5eef0" />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Line type="monotone" dataKey="count" stroke="#0f766e" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          ) : (
            <Empty label="No processing volume yet" />
          )}
        </Panel>
        <Panel title="Fastest / Slowest" wide>
          <div className="uan-split-inner">
            <div>
              <h4>Fastest</h4>
              <ul className="uan-rank-list">
                {(processing?.fastest || []).map((item) => (
                  <li key={`fast-${item.id}`}>
                    <span>{item.document_name}</span>
                    <em>{formatMs(item.total_ms)}</em>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h4>Slowest</h4>
              <ul className="uan-rank-list">
                {(processing?.slowest || []).map((item) => (
                  <li key={`slow-${item.id}`}>
                    <span>{item.document_name}</span>
                    <em>{formatMs(item.total_ms)}</em>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </Panel>
      </div>

      <div className="uan-grid">
        <Panel title="Banking Analytics" subtitle="From statements, passbooks, vouchers, and transaction reports" wide>
          <div className="uan-kpi-grid compact">
            <KpiCard label="Total Transactions" value={formatNumber(banking?.total_transactions || 0)} />
            <KpiCard label="Total Debit" value={formatNumber(banking?.total_debit || 0)} />
            <KpiCard label="Total Credit" value={formatNumber(banking?.total_credit || 0)} />
            <KpiCard
              label="Average Transaction Value"
              value={formatNumber(banking?.average_transaction_value || 0)}
            />
            <KpiCard label="Largest Transaction" value={formatNumber(banking?.largest_transaction || 0)} />
            <KpiCard label="Smallest Transaction" value={formatNumber(banking?.smallest_transaction || 0)} />
          </div>
          <div className="uan-split-inner" style={{ marginTop: '1rem' }}>
            <ResponsiveContainer width="100%" height={220}>
              <AreaChart data={banking?.volume_trend || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5eef0" />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Area type="monotone" dataKey="count" stroke="#0f766e" fill="rgba(20,184,166,0.2)" />
              </AreaChart>
            </ResponsiveContainer>
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={banking?.monthly_breakdown || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5eef0" />
                <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                <YAxis />
                <Tooltip />
                <Legend />
                <Bar dataKey="debit" fill="#0d5c56" radius={[4, 4, 0, 0]} />
                <Bar dataKey="credit" fill="#14b8a6" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Panel>
      </div>

      <div className="uan-grid">
        <Panel title="Handwritten Analytics">
          <div className="uan-stat-stack">
            <div>
              <span>Total Handwritten Documents</span>
              <strong>{formatNumber(handwritten?.total_handwritten || 0)}</strong>
            </div>
            <div>
              <span>Average Readability Score</span>
              <strong>{(handwritten?.average_readability || 0).toFixed(1)}%</strong>
            </div>
            <div>
              <span>Average OCR Confidence</span>
              <strong>{(handwritten?.average_ocr_confidence || 0).toFixed(1)}%</strong>
            </div>
            <div>
              <span>Average Cleanup Improvement</span>
              <strong>{(handwritten?.average_cleanup_improvement || 0).toFixed(1)}%</strong>
            </div>
          </div>
          {(handwritten?.quality_distribution || []).length ? (
            <ResponsiveContainer width="100%" height={180}>
              <BarChart data={handwritten?.quality_distribution || []}>
                <XAxis dataKey="bucket" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="count" fill="#7c3aed" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : null}
        </Panel>

        <Panel title="Document Quality">
          <div className="uan-stat-stack">
            <div>
              <span>Average Quality Score</span>
              <strong>{(quality?.average_quality || 0).toFixed(1)}%</strong>
            </div>
            <div>
              <span>Average Readability Score</span>
              <strong>{(quality?.average_readability || 0).toFixed(1)}%</strong>
            </div>
            <div>
              <span>Rotation Detection Count</span>
              <strong>{formatNumber(quality?.rotation_detection_count || 0)}</strong>
            </div>
          </div>
          {(quality?.quality_trend || []).length ? (
            <ResponsiveContainer width="100%" height={180}>
              <LineChart data={quality?.quality_trend || []}>
                <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                <YAxis domain={[0, 100]} />
                <Tooltip />
                <Line type="monotone" dataKey="average_quality" stroke="#0f766e" strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          ) : null}
        </Panel>

        <Panel title="Blur Distribution">
          {(quality?.blur_distribution || []).length ? (
            <ResponsiveContainer width="100%" height={260}>
              <PieChart>
                <Pie
                  data={quality?.blur_distribution || []}
                  dataKey="count"
                  nameKey="bucket"
                  outerRadius={90}
                >
                  {(quality?.blur_distribution || []).map((entry, index) => (
                    <Cell key={entry.bucket} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <Empty label="No blur metrics" />
          )}
        </Panel>
      </div>

      <div className="uan-grid">
        <Panel title="Entity Analytics" subtitle="Most common extracted entities" wide>
          <div className="uan-entity-grid">
            <EntityList title="Names" items={entities?.most_common_names || []} />
            <EntityList title="Organizations" items={entities?.most_common_organizations || []} />
            <EntityList title="Dates" items={entities?.most_common_dates || []} />
            <EntityList title="Amounts" items={entities?.most_common_amounts || []} />
            <EntityList title="Locations" items={entities?.most_common_locations || []} />
          </div>
          {(entities?.frequency || []).length ? (
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={entities?.frequency || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5eef0" />
                <XAxis dataKey="type" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="count" fill="#1a2332" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : null}
        </Panel>
      </div>

      <Panel title="Recent Activity" subtitle="Enterprise activity feed across Universal Document Intelligence">
        <div className="uan-activity">
          {(activity?.items || []).map((item, index) => (
            <article key={`${item.timestamp}-${item.event}-${index}`} className="uan-activity-item">
              <div className="uan-activity-dot" />
              <div>
                <strong>{item.label}</strong>
                <p>{item.detail}</p>
              </div>
              <time>{new Date(item.timestamp).toLocaleString()}</time>
            </article>
          ))}
          {!activity?.items?.length ? <div className="uan-empty">No recent activity</div> : null}
        </div>
      </Panel>
    </div>
  )
}
