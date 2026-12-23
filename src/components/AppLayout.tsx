import { useEffect, useMemo, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { useTheme } from '../theme/ThemeContext'
import BrandMark, { BrandWord } from './BrandMark'

type NavMeta = {
  title: string
  subtitle: string
}

const PAGE_META: Record<string, NavMeta> = {
  '/': {
    title: 'Home',
    subtitle: 'Product overview, features, and industry use cases.',
  },
  '/workspace/projects': {
    title: 'Project',
    subtitle: 'Manage company projects and document workspaces.',
  },
  '/workspace/my-approvals': {
    title: 'My Approval',
    subtitle: 'Review and act on pending approval requests.',
  },
  '/workspace/workflow': {
    title: 'Workflow',
    subtitle: 'Configure document routing and approval workflows.',
  },
  '/workspace/workflow/new': {
    title: 'Create Workflow',
    subtitle: 'Select a project and AI-enabled folder, then assign approvers for each level.',
  },
  '/workspace/users': {
    title: 'Add User',
    subtitle: 'Add and manage users within your company workspace.',
  },
  '/workspace/rbac': {
    title: 'RBAC',
    subtitle: 'Configure roles and access permissions across projects and tools.',
  },
  '/document-intelligence': {
    title: 'Document Intelligence',
    subtitle: 'Upload documents to extract structured data and insights.',
  },
  '/universal-documents': {
    title: 'Universal Document Intelligence',
    subtitle:
      'Extract structured insights from banking documents, financial statements, vouchers, audit reports, and more.',
  },
  '/analytics': {
    title: 'Analytics',
    subtitle: 'Track processing trends, volumes, and document health.',
  },
  '/admin/members': {
    title: 'User Management',
    subtitle: 'Create member accounts that can only access their own documents.',
  },
  '/admin/companies/new': {
    title: 'Manage Company',
    subtitle: 'View, add, and manage the companies registered in SmartDoc.',
  },
  '/intelligent-qna': {
    title: 'Intelligent Document Q&A',
    subtitle: 'Upload multiple documents and ask grounded questions across all of them.',
  },
  '/document-comparison/smart-compare': {
    title: 'Smart Compare',
    subtitle: 'Fuzzy text diff with same / added / removed filters.',
  },
  '/document-comparison/side-by-side': {
    title: 'Side by Side Compare',
    subtitle: 'Visual PDF review with page-synced word highlights.',
  },
  '/pii-detector': {
    title: 'Sensitive Data Detection',
    subtitle: 'Detect and mask personally identifiable and protected health information.',
  },
  '/audit-trail': {
    title: 'Activity Log',
    subtitle: 'Review user and document activity across SmartDoc modules.',
  },
  '/batch-processing': {
    title: 'Bulk Processing',
    subtitle: 'Schedule and simulate enterprise document batch jobs.',
  },
  '/batch-processing/config': {
    title: 'Configuration',
    subtitle: 'Create scheduled batch jobs and review execution history.',
  },
  '/batch-processing/upload': {
    title: 'Batch Upload',
    subtitle: 'Upload documents into an existing Batch Job and review processing results.',
  },
}

const TOOL_KEYS = [
  'document-intelligence',
  'universal-documents',
  'analytics',
  'intelligent-qna',
  'document-comparison',
  'pii-detector',
  'audit-trail',
  'batch-processing',
]

function IconHome() {
  return (
    <svg className="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M4.5 10.5 12 4.5l7.5 6V19a1.5 1.5 0 0 1-1.5 1.5h-4.5v-5.5h-3V20.5H6A1.5 1.5 0 0 1 4.5 19v-8.5Z" strokeLinejoin="round" />
    </svg>
  )
}

function IconDoc() {
  return (
    <svg className="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M7 3.5h7.5L19 8v12.5a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4.5a1 1 0 0 1 1-1Z" />
      <path d="M14.5 3.5V8H19" />
      <path d="M9 12h6M9 15.5h6" strokeLinecap="round" />
    </svg>
  )
}

function IconChart() {
  return (
    <svg className="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M4 19.5h16" strokeLinecap="round" />
      <path d="M7 16V10" strokeLinecap="round" />
      <path d="M12 16V6" strokeLinecap="round" />
      <path d="M17 16v-4" strokeLinecap="round" />
    </svg>
  )
}

function IconChat() {
  return (
    <svg className="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M5 6.5A2.5 2.5 0 0 1 7.5 4h9A2.5 2.5 0 0 1 19 6.5v7A2.5 2.5 0 0 1 16.5 16H10l-4 3.5V6.5Z" />
      <path d="M8.5 9h7M8.5 12h4.5" strokeLinecap="round" />
    </svg>
  )
}

function IconCompare() {
  return (
    <svg className="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
      <rect x="3.5" y="5" width="7" height="14" rx="1.5" />
      <rect x="13.5" y="5" width="7" height="14" rx="1.5" />
      <path d="M7 9h0.01M7 12h0.01M17 9h0.01M17 12h0.01" strokeLinecap="round" />
    </svg>
  )
}

function IconSpark() {
  return (
    <svg className="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M12 3.5v3.2M12 17.3V20.5M4.8 12H8M16 12h3.2" strokeLinecap="round" />
      <path d="m7.2 7.2 2.1 2.1M14.7 14.7l2.1 2.1M16.8 7.2l-2.1 2.1M9.3 14.7l-2.1 2.1" strokeLinecap="round" />
      <circle cx="12" cy="12" r="2.6" />
    </svg>
  )
}

function IconSettings() {
  return (
    <svg className="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
      <circle cx="12" cy="12" r="3" />
      <path
        d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9c0 .7.4 1.3 1.1 1.5H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1.1Z"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function IconShield() {
  return (
    <svg className="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M12 3.5 19 6.5v5.2c0 4.4-2.9 7.5-7 8.8-4.1-1.3-7-4.4-7-8.8V6.5L12 3.5Z" strokeLinejoin="round" />
      <path d="M9.5 12.2 11.2 14l3.5-3.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function IconAudit() {
  return (
    <svg className="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M7 4.5h7.5L18 8v11.5a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V5.5a1 1 0 0 1 1-1Z" />
      <path d="M14.5 4.5V8H18" />
      <path d="M9 12h6M9 15h6M9 18h3.5" strokeLinecap="round" />
    </svg>
  )
}

function IconBatch() {
  return (
    <svg className="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
      <rect x="4" y="4.5" width="16" height="4" rx="1.2" />
      <rect x="4" y="10" width="16" height="4" rx="1.2" />
      <rect x="4" y="15.5" width="16" height="4" rx="1.2" />
    </svg>
  )
}

function IconMenu() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M4 7h16M4 12h16M4 17h16" strokeLinecap="round" />
    </svg>
  )
}

function IconCollapse() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M15 6 9 12l6 6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function IconSun() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
      <circle cx="12" cy="12" r="4" />
      <path
        d="M12 2.75v2.1M12 19.15v2.1M21.25 12h-2.1M4.85 12H2.75M18.54 5.46l-1.48 1.48M6.94 17.06l-1.48 1.48M18.54 18.54l-1.48-1.48M6.94 6.94 5.46 5.46"
        strokeLinecap="round"
      />
    </svg>
  )
}

function IconMoon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
      <path
        d="M20.2 13.35A7.7 7.7 0 0 1 10.65 3.8 7.85 7.85 0 1 0 20.2 13.35Z"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function getUserInitials(name?: string | null, email?: string | null) {
  const source = (name || email || 'U').trim()
  const parts = source.split(/\s+/).filter(Boolean)
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase()
  }
  return source.slice(0, 2).toUpperCase()
}

export default function AppLayout() {
  const location = useLocation()
  const navigate = useNavigate()
  const { theme, toggleTheme } = useTheme()
  const {
    user,
    isAdmin,
    isClientAdmin,
    isCompanyUser,
    canUseTool,
    workflowAccess,
    logout,
    refresh,
  } = useAuth()
  const hasAnyTool = TOOL_KEYS.some((key) => canUseTool(key))
  const userInitials = useMemo(
    () => getUserInitials(user?.name, user?.email),
    [user?.name, user?.email],
  )
  const [mobileOpen, setMobileOpen] = useState(false)
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem('smartdoc-nav-collapsed') === '1'
    } catch {
      return false
    }
  })
  const [compareOpen, setCompareOpen] = useState(
    location.pathname.startsWith('/document-comparison'),
  )
  const [settingsOpen, setSettingsOpen] = useState(
    location.pathname.startsWith('/admin'),
  )
  const [batchOpen, setBatchOpen] = useState(
    location.pathname.startsWith('/batch-processing'),
  )

  const immersive =
    location.pathname === '/' ||
    location.pathname === '/document-intelligence' ||
    location.pathname === '/universal-documents' ||
    location.pathname === '/document-comparison/side-by-side' ||
    location.pathname === '/document-comparison/smart-compare'

  useEffect(() => {
    if (isCompanyUser) void refresh()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname])

  useEffect(() => {
    setMobileOpen(false)
    if (location.pathname.startsWith('/document-comparison')) {
      setCompareOpen(true)
    }
    if (location.pathname.startsWith('/admin')) {
      setSettingsOpen(true)
    }
    if (location.pathname.startsWith('/batch-processing')) {
      setBatchOpen(true)
    }
  }, [location.pathname])

  useEffect(() => {
    try {
      localStorage.setItem('smartdoc-nav-collapsed', collapsed ? '1' : '0')
    } catch {
      // ignore
    }
  }, [collapsed])

  const meta =
    PAGE_META[location.pathname] ??
    (location.pathname.includes('/batch-processing/upload/results/') &&
    location.pathname.includes('/document/')
      ? {
          title: 'Document Viewer',
          subtitle: 'Review extracted fields and document preview for a batch upload.',
        }
      : location.pathname.startsWith('/admin/companies/') &&
          location.pathname.endsWith('/users')
        ? {
            title: 'Company Users',
            subtitle: 'Manage employees, roles, and access for this company.',
          }
      : location.pathname.startsWith('/admin/companies/') &&
          location.pathname.endsWith('/usage')
        ? {
            title: 'Company Usage & Cost',
            subtitle: 'Track AI token consumption, storage, database, and Azure resource costs.',
          }
      : location.pathname.startsWith('/batch-processing/upload/results/')
        ? {
            title: 'Batch Results',
            subtitle: 'Review uploaded documents and processing status for a batch job.',
          }
      : location.pathname.startsWith('/workspace/workflow/')
        ? {
            title: 'Workflow Details',
            subtitle: 'View workflow configuration and approval levels.',
          }
      : location.pathname.startsWith('/workspace/my-approvals/')
        ? {
            title: 'Approval Review',
            subtitle: 'Review extracted data and approve or reject it.',
          }
      : location.pathname.startsWith('/workspace/projects/') && location.pathname.endsWith('/ai')
        ? {
            title: 'Extracted Data',
            subtitle: 'Review AI-extracted fields alongside the document.',
          }
        : {
            title: 'SmartDoc',
            subtitle: 'Document intelligence workspace',
          })


  const compareActive = location.pathname.startsWith('/document-comparison')
  const settingsActive = location.pathname.startsWith('/admin')
  const batchActive = location.pathname.startsWith('/batch-processing')

  return (
    <div className={`app-shell${collapsed ? ' nav-collapsed' : ''}${immersive ? ' immersive' : ''}`}>
      <div
        className={`backdrop${mobileOpen ? ' visible' : ''}`}
        onClick={() => setMobileOpen(false)}
        aria-hidden={!mobileOpen}
      />

      <aside className={`sidebar${mobileOpen ? ' open' : ''}${collapsed ? ' collapsed' : ''}`}>
        <div className="brand">
          <BrandMark className="brand-mark" size={38} />
          <div className="brand-text">
            <BrandWord className="brand-name" />
            <span className="brand-tag">Document Intelligence</span>
          </div>
          <button
            type="button"
            className="nav-collapse-btn"
            onClick={() => setCollapsed((value) => !value)}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={collapsed ? 'Expand' : 'Collapse'}
          >
            <IconCollapse />
          </button>
        </div>

        <nav className="nav" aria-label="Primary">
          <NavLink
            to="/"
            end
            className={({ isActive }) => `nav-item${isActive ? ' active' : ''}`}
            title="Home"
          >
            <IconHome />
            <span className="nav-label">Home</span>
          </NavLink>

          {isCompanyUser ? (
            <div className="nav-section">
              <div className="nav-section-label">Workspace</div>
              <NavLink
                to="/workspace/projects"
                className={({ isActive }) => `nav-item${isActive ? ' active' : ''}`}
                title="Project"
              >
                <svg className="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
                  <path d="M3.5 7.5a2 2 0 0 1 2-2h4.2l2 2h6.8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2v-10Z" strokeLinejoin="round" />
                </svg>
                <span className="nav-label">Project</span>
              </NavLink>
              <NavLink
                to="/workspace/my-approvals"
                className={({ isActive }) => `nav-item${isActive ? ' active' : ''}`}
                title="My Approval"
              >
                <svg className="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
                  <circle cx="12" cy="12" r="8.5" />
                  <path d="m8.5 12.2 2.4 2.4 4.6-4.8" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                <span className="nav-label">My Approval</span>
              </NavLink>
              {workflowAccess.read ? (
                <NavLink
                  to="/workspace/workflow"
                  className={({ isActive }) => `nav-item${isActive ? ' active' : ''}`}
                  title="Workflow"
                >
                  <svg className="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
                    <rect x="3.5" y="4.5" width="6.5" height="5.5" rx="1.2" />
                    <rect x="14" y="14" width="6.5" height="5.5" rx="1.2" />
                    <path d="M10 7.25h4a2 2 0 0 1 2 2V14" strokeLinecap="round" />
                  </svg>
                  <span className="nav-label">Workflow</span>
                </NavLink>
              ) : null}
            </div>
          ) : null}

          {isCompanyUser && hasAnyTool ? <div className="nav-section-label">Tools</div> : null}

          {canUseTool('document-intelligence') ? (
            <NavLink
              to="/document-intelligence"
              className={({ isActive }) => `nav-item${isActive ? ' active' : ''}`}
              title="Document Intelligence"
            >
              <IconDoc />
              <span className="nav-label">Document Intelligence</span>
            </NavLink>
          ) : null}

          {canUseTool('universal-documents') ? (
            <NavLink
              to="/universal-documents"
              className={({ isActive }) => `nav-item${isActive ? ' active' : ''}`}
              title="Universal Document Intelligence"
            >
              <IconSpark />
              <span className="nav-label">Universal Document Intelligence</span>
            </NavLink>
          ) : null}

          {canUseTool('analytics') ? (
            <NavLink
              to="/analytics"
              className={({ isActive }) => `nav-item${isActive ? ' active' : ''}`}
              title="Analytics"
            >
              <IconChart />
              <span className="nav-label">Analytics</span>
            </NavLink>
          ) : null}

          {canUseTool('intelligent-qna') ? (
            <NavLink
              to="/intelligent-qna"
              className={({ isActive }) => `nav-item${isActive ? ' active' : ''}`}
              title="Intelligent Document Q&A"
            >
              <IconChat />
              <span className="nav-label">Intelligent Document Q&A</span>
            </NavLink>
          ) : null}

          {canUseTool('document-comparison') ? (
          <div className="nav-group">
            <button
              type="button"
              className={`nav-toggle${compareActive ? ' active' : ''}`}
              onClick={() => {
                if (collapsed) setCollapsed(false)
                setCompareOpen((open) => !open)
              }}
              aria-expanded={compareOpen}
              title="Document Comparison"
            >
              <IconCompare />
              <span className="nav-label">Document Comparison</span>
              <svg
                className={`chevron${compareOpen ? ' open' : ''}`}
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <path d="m9 6 6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>

            <div className={`nav-children${compareOpen ? ' open' : ''}`}>
              <div className="nav-children-inner">
                <NavLink
                  to="/document-comparison/smart-compare"
                  className={({ isActive }) => `nav-child${isActive ? ' active' : ''}`}
                >
                  Smart Compare
                </NavLink>
                <NavLink
                  to="/document-comparison/side-by-side"
                  className={({ isActive }) => `nav-child${isActive ? ' active' : ''}`}
                >
                  Side by Side Compare
                </NavLink>
              </div>
            </div>
          </div>
          ) : null}

          {canUseTool('pii-detector') ? (
            <NavLink
              to="/pii-detector"
              className={({ isActive }) => `nav-item${isActive ? ' active' : ''}`}
              title="Sensitive Data Detection"
            >
              <IconShield />
              <span className="nav-label">Sensitive Data Detection</span>
            </NavLink>
          ) : null}

          {canUseTool('audit-trail') ? (
            <NavLink
              to="/audit-trail"
              className={({ isActive }) => `nav-item${isActive ? ' active' : ''}`}
              title="Activity Log"
            >
              <IconAudit />
              <span className="nav-label">Activity Log</span>
            </NavLink>
          ) : null}

          {canUseTool('batch-processing') ? (
          <div className="nav-group">
            <button
              type="button"
              className={`nav-toggle${batchActive ? ' active' : ''}`}
              onClick={() => {
                if (collapsed) setCollapsed(false)
                setBatchOpen((open) => !open)
              }}
              aria-expanded={batchOpen}
              title="Bulk Processing"
            >
              <IconBatch />
              <span className="nav-label">Bulk Processing</span>
              <svg
                className={`chevron${batchOpen ? ' open' : ''}`}
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <path d="m9 6 6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>

            <div className={`nav-children${batchOpen ? ' open' : ''}`}>
              <div className="nav-children-inner">
                <NavLink
                  to="/batch-processing/config"
                  className={({ isActive }) => `nav-child${isActive ? ' active' : ''}`}
                >
                  Configuration
                </NavLink>
                <NavLink
                  to="/batch-processing/upload"
                  className={({ isActive }) => `nav-child${isActive ? ' active' : ''}`}
                >
                  Batch Upload
                </NavLink>
              </div>
            </div>
          </div>
          ) : null}

          {isClientAdmin ? (
            <div className="nav-section">
              <div className="nav-section-label">Administration</div>
              <NavLink
                to="/workspace/users"
                className={({ isActive }) => `nav-item${isActive ? ' active' : ''}`}
                title="Add User"
              >
                <svg className="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
                  <circle cx="9.5" cy="8.5" r="3.5" />
                  <path d="M3.5 19c.6-3.2 3-5 6-5s5.4 1.8 6 5" strokeLinecap="round" />
                  <path d="M18.5 8.5v5M16 11h5" strokeLinecap="round" />
                </svg>
                <span className="nav-label">Add User</span>
              </NavLink>
              <NavLink
                to="/workspace/rbac"
                className={({ isActive }) => `nav-item${isActive ? ' active' : ''}`}
                title="RBAC"
              >
                <svg className="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
                  <path d="M12 3.5 5 6.5v5.3c0 4.4 3 8.1 7 9.2 4-1.1 7-4.8 7-9.2V6.5l-7-3Z" strokeLinejoin="round" />
                  <path d="m9.2 12 2 2 3.8-4" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                <span className="nav-label">RBAC</span>
              </NavLink>
            </div>
          ) : null}

          {isAdmin ? (
            <div className="nav-group">
              <button
                type="button"
                className={`nav-toggle${settingsActive ? ' active' : ''}`}
                onClick={() => {
                  if (collapsed) setCollapsed(false)
                  setSettingsOpen((open) => !open)
                }}
                aria-expanded={settingsOpen}
                title="Administration"
              >
                <IconSettings />
                <span className="nav-label">Administration</span>
                <svg
                  className={`chevron${settingsOpen ? ' open' : ''}`}
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <path d="m9 6 6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>

              <div className={`nav-children${settingsOpen ? ' open' : ''}`}>
                <div className="nav-children-inner">
                  <NavLink
                    to="/admin/companies/new"
                    className={({ isActive }) => `nav-child with-icon${isActive ? ' active' : ''}`}
                  >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
                      <circle cx="12" cy="12" r="8.5" />
                      <path d="M12 8.5v7M8.5 12h7" strokeLinecap="round" />
                    </svg>
                    Manage Company
                  </NavLink>
                </div>
              </div>
            </div>
          ) : null}
        </nav>

        <div className="sidebar-footer sidebar-user">
          <div className="sidebar-user-row">
            <div className="sidebar-user-avatar" aria-hidden>
              {userInitials}
            </div>
            <div className="sidebar-user-meta">
              <strong>{user?.name || user?.email}</strong>
              <span>{user?.user_type || (user?.role === 'admin' ? 'Admin' : 'Member')}</span>
            </div>
            <button
              type="button"
              className="sidebar-theme"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              title={theme === 'dark' ? 'Light theme' : 'Dark theme'}
            >
              {theme === 'dark' ? <IconSun /> : <IconMoon />}
            </button>
          </div>
          <button
            type="button"
            className="sidebar-logout"
            onClick={() => {
              logout()
              navigate('/login', { replace: true })
            }}
          >
            Sign out
          </button>
        </div>
      </aside>

      <div className="main">
        {!immersive ? (
          <header className="topbar">
            <div className="topbar-leading">
              <button
                type="button"
                className="mobile-toggle"
                onClick={() => setMobileOpen(true)}
                aria-label="Open navigation"
              >
                <IconMenu />
              </button>
              <div>
                <h1 className="topbar-title">{meta.title}</h1>
                <p className="topbar-sub">{meta.subtitle}</p>
              </div>
            </div>
          </header>
        ) : (
          <button
            type="button"
            className="mobile-toggle immersive-menu"
            onClick={() => setMobileOpen(true)}
            aria-label="Open navigation"
          >
            <IconMenu />
          </button>
        )}

        <main className={`content${immersive ? ' content-immersive' : ''}`}>
          <Outlet />
        </main>
      </div>
    </div>
  )
}
