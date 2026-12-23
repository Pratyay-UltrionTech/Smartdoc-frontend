import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  getPlatformOverview,
  getWorkspaceOverview,
  type PlatformOverview,
  type WorkspaceOverview,
} from '../api/companies'
import { useAuth } from '../auth/AuthContext'

const INDUSTRIES = [
  {
    name: 'Finance',
    summary: 'Loan files, KYC packs, statements, and audit trails.',
  },
  {
    name: 'Healthcare',
    summary: 'Clinical notes, discharge summaries, and referral packs.',
  },
  {
    name: 'Insurance',
    summary: 'Claims, policies, endorsements, and underwriting files.',
  },
  {
    name: 'Legal',
    summary: 'Contracts, amendments, and discovery document sets.',
  },
  {
    name: 'Government',
    summary: 'Applications, permits, and compliance binders.',
  },
  {
    name: 'Enterprise',
    summary: 'SOPs, vendor packs, and onboarding documents.',
  },
]

function formatCount(value: number): string {
  return new Intl.NumberFormat().format(value || 0)
}

function formatUsd(value: number): string {
  if (!value) return '$0.00'
  if (value < 0.01) return `$${value.toFixed(4)}`
  return `$${value.toFixed(2)}`
}

function formatBytes(bytes: number): string {
  if (!bytes || bytes < 1024) return `${bytes || 0} B`
  if (bytes < 1024 ** 2) return `${(bytes / 1024).toFixed(1)} KB`
  if (bytes < 1024 ** 3) return `${(bytes / 1024 ** 2).toFixed(2)} MB`
  return `${(bytes / 1024 ** 3).toFixed(2)} GB`
}

function AdminHome() {
  const [overview, setOverview] = useState<PlatformOverview | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    setLoading(true)
    getPlatformOverview()
      .then((data) => {
        if (active) setOverview(data)
      })
      .catch((err: unknown) => {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load workspace overview.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  const resources = overview
    ? [
        {
          label: 'Document storage',
          detail: `${formatBytes(overview.resources.blob_storage.size_bytes)} · ${formatCount(overview.resources.blob_storage.files)} files`,
          cost: overview.resources.blob_storage.cost_usd,
        },
        {
          label: 'Database',
          detail: `${formatBytes(overview.resources.mongodb.size_bytes)} · ${formatCount(overview.resources.mongodb.documents)} records`,
          cost: overview.resources.mongodb.cost_usd,
        },
        {
          label: 'OCR',
          detail: `${formatCount(overview.resources.ocr.pages)} pages · ${formatCount(overview.resources.ocr.calls)} runs`,
          cost: overview.resources.ocr.cost_usd,
        },
        {
          label: 'Search index',
          detail: `${formatCount(overview.resources.vector_search.indexed_chunks)} chunks · ${formatCount(overview.resources.vector_search.queries)} queries`,
          cost: overview.resources.vector_search.cost_usd,
        },
        {
          label: 'AI processing',
          detail: `${formatCount(overview.resources.ai.tokens)} tokens · ${formatCount(overview.resources.ai.calls)} runs`,
          cost: overview.resources.ai.cost_usd,
        },
      ]
    : []

  return (
    <div className="ops-home">
      <header className="ops-hero">
        <h1>Workspace overview</h1>
        <Link to="/admin/companies/new" className="ops-link">
          Manage companies
        </Link>
      </header>

      {error ? <p className="ops-error">{error}</p> : null}

      <section className="ops-kpis" aria-label="Platform totals">
        <article className="ops-kpi">
          <span>Total companies</span>
          <strong>{loading || !overview ? '—' : formatCount(overview.companies.total)}</strong>
          <p>
            {overview
              ? `${formatCount(overview.companies.active)} active · ${formatCount(overview.companies.stopped)} stopped`
              : '—'}
          </p>
        </article>
        <article className="ops-kpi">
          <span>Resource use</span>
          <strong>{loading || !overview ? '—' : formatCount(overview.resources.events)}</strong>
          <p>
            {overview
              ? `${formatBytes(overview.resources.blob_storage.size_bytes)} · ${formatCount(overview.documents.files)} files`
              : '—'}
          </p>
        </article>
        <article className="ops-kpi ops-kpi-cost">
          <span>Estimated cost</span>
          <strong>{loading || !overview ? '—' : formatUsd(overview.cost.total_estimated_usd)}</strong>
        </article>
      </section>

      <section className="ops-stats" aria-label="Document library">
        {[
          ['Users', overview?.companies.users],
          ['Projects', overview?.documents.projects],
          ['Folders', overview?.documents.folders],
          ['Files', overview?.documents.files],
        ].map(([label, value]) => (
          <article key={String(label)}>
            <span>{label}</span>
            <strong>{loading || value == null ? '—' : formatCount(Number(value))}</strong>
          </article>
        ))}
      </section>

      <section className="ops-panel">
        <div className="ops-panel-head">
          <h2>Cost breakdown</h2>
        </div>
        <div className="ops-resource-list">
          {loading
            ? <p className="ops-muted">Loading resource totals…</p>
            : resources.map((item) => (
                <div key={item.label} className="ops-resource">
                  <div>
                    <strong>{item.label}</strong>
                    <span>{item.detail}</span>
                  </div>
                  <b>{formatUsd(item.cost)}</b>
                </div>
              ))}
        </div>
      </section>

      <section className="ops-panel">
        <div className="ops-panel-head">
          <h2>Companies</h2>
        </div>
        <div className="ops-table-wrap">
          <table className="ops-table">
            <thead>
              <tr>
                <th>Company</th>
                <th>Status</th>
                <th>Users</th>
                <th>Files</th>
                <th>Storage</th>
                <th>Resource runs</th>
                <th>Est. cost</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} className="ops-muted">Loading companies…</td>
                </tr>
              ) : overview && overview.company_rows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="ops-muted">No companies yet.</td>
                </tr>
              ) : (
                overview?.company_rows.map((company) => (
                  <tr key={company.id}>
                    <td>{company.name}</td>
                    <td>
                      <span className={`ops-status${company.is_active ? ' is-active' : ''}`}>
                        {company.is_active ? 'Active' : 'Stopped'}
                      </span>
                    </td>
                    <td>{formatCount(company.user_count)}</td>
                    <td>{formatCount(company.file_count)}</td>
                    <td>{formatBytes(company.storage_bytes)}</td>
                    <td>{formatCount(company.resource_events)}</td>
                    <td>{formatUsd(company.estimated_cost_usd)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  )
}

function WorkspaceHome() {
  return (
    <div className="home">
      <section className="home-hero">
        <div className="home-hero-copy">
          <p className="home-brand">SmartDoc</p>
          <h1 className="home-hero-title">
            Document work,
            <span> clarified.</span>
          </h1>
          <p className="home-hero-lead">
            Extract fields, ask across files, and compare versions — grounded in the documents
            your team already trusts.
          </p>
          <div className="home-hero-actions">
            <Link to="/document-intelligence" className="home-cta home-cta-primary">
              Start extracting
            </Link>
            <Link to="/intelligent-qna" className="home-cta home-cta-secondary">
              Ask your docs
            </Link>
          </div>
        </div>

        <div className="home-hero-visual" aria-hidden="true">
          <div className="home-sheet home-sheet-back" />
          <div className="home-sheet home-sheet-mid" />
          <div className="home-sheet home-sheet-front">
            <span className="home-sheet-line short" />
            <span className="home-sheet-line" />
            <span className="home-sheet-line" />
            <span className="home-sheet-line mid" />
            <span className="home-sheet-chip">Policy · Fields · Sources</span>
          </div>
        </div>
      </section>

      <section className="home-section home-section-industries" aria-labelledby="home-use-cases">
        <div className="home-section-head">
          <h2 id="home-use-cases">Built for document-heavy teams</h2>
          <p>Where SmartDoc earns its keep.</p>
        </div>
        <div className="home-industry-grid">
          {INDUSTRIES.map((industry) => (
            <article key={industry.name} className="home-industry">
              <h3>{industry.name}</h3>
              <p>{industry.summary}</p>
            </article>
          ))}
        </div>
      </section>
    </div>
  )
}

function ClientAdminHome() {
  const [overview, setOverview] = useState<WorkspaceOverview | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    setLoading(true)
    getWorkspaceOverview()
      .then((data) => {
        if (active) setOverview(data)
      })
      .catch((err: unknown) => {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load workspace overview.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  return (
    <div className="ops-home">
      <header className="ops-hero">
        <h1>{overview?.company.name ? `${overview.company.name} overview` : 'Workspace overview'}</h1>
        <Link to="/workspace/projects" className="ops-link">
          Open projects
        </Link>
      </header>

      {error ? <p className="ops-error">{error}</p> : null}

      <section className="ops-kpis" aria-label="Workspace totals">
        <article className="ops-kpi">
          <span>Projects</span>
          <strong>{loading || !overview ? '—' : formatCount(overview.projects)}</strong>
          <p>{overview ? `${formatCount(overview.folders)} folders` : '—'}</p>
        </article>
        <article className="ops-kpi">
          <span>Files</span>
          <strong>{loading || !overview ? '—' : formatCount(overview.files)}</strong>
          <p>{overview ? `${formatBytes(overview.storage_bytes)} stored` : '—'}</p>
        </article>
        <article className="ops-kpi">
          <span>Members</span>
          <strong>{loading || !overview ? '—' : formatCount(overview.members.total)}</strong>
          <p>{overview ? `${formatCount(overview.members.active)} active` : '—'}</p>
        </article>
      </section>

      <section className="ops-stats" aria-label="Workspace activity">
        {[
          ['Folders', overview?.folders],
          ['Workflows', overview?.workflows],
          ['Pending approvals', overview?.approvals.pending],
          ['Total approvals', overview?.approvals.total],
        ].map(([label, value]) => (
          <article key={String(label)}>
            <span>{label}</span>
            <strong>{loading || value == null ? '—' : formatCount(Number(value))}</strong>
          </article>
        ))}
      </section>

      <section className="ops-panel">
        <div className="ops-panel-head">
          <h2>Projects</h2>
        </div>
        <div className="ops-table-wrap">
          <table className="ops-table">
            <thead>
              <tr>
                <th>Project</th>
                <th>Folders</th>
                <th>Files</th>
                <th>Storage</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={4} className="ops-muted">Loading projects…</td>
                </tr>
              ) : overview && overview.project_rows.length === 0 ? (
                <tr>
                  <td colSpan={4} className="ops-muted">No projects yet.</td>
                </tr>
              ) : (
                overview?.project_rows.map((project) => (
                  <tr key={project.id}>
                    <td>{project.name}</td>
                    <td>{formatCount(project.folders)}</td>
                    <td>{formatCount(project.files)}</td>
                    <td>{formatBytes(project.storage_bytes)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  )
}

export default function HomePage() {
  const { isAdmin, isClientAdmin } = useAuth()
  if (isAdmin) return <AdminHome />
  if (isClientAdmin) return <ClientAdminHome />
  return <WorkspaceHome />
}
