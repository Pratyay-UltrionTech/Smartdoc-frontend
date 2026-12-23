import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'

export function RequireAuth() {
  const { user, loading } = useAuth()
  const location = useLocation()

  if (loading) {
    return (
      <div className="auth-loading">
        <div className="auth-spinner" />
        <p>Loading SmartDoc…</p>
      </div>
    )
  }

  if (!user) {
    if (location.pathname === '/') return <Navigate to="/welcome" replace />
    return <Navigate to="/login" replace state={{ from: location.pathname }} />
  }

  return <Outlet />
}

export function RequireAdmin() {
  const { user, loading, isAdmin } = useAuth()

  if (loading) {
    return (
      <div className="auth-loading">
        <div className="auth-spinner" />
        <p>Loading SmartDoc…</p>
      </div>
    )
  }

  if (!user) return <Navigate to="/login" replace />
  if (!isAdmin) return <Navigate to="/" replace />
  return <Outlet />
}

export function RequireClientAdmin() {
  const { isClientAdmin } = useAuth()
  if (!isClientAdmin) return <Navigate to="/" replace />
  return <Outlet />
}

export function RequireCompanyUser() {
  const { isCompanyUser } = useAuth()
  if (!isCompanyUser) return <Navigate to="/" replace />
  return <Outlet />
}

export function RequireTool({ toolKey }: { toolKey: string }) {
  const { canUseTool } = useAuth()
  if (!canUseTool(toolKey)) return <Navigate to="/" replace />
  return <Outlet />
}

export function RequireWorkflow() {
  const { workflowAccess } = useAuth()
  if (!workflowAccess.read) return <Navigate to="/" replace />
  return <Outlet />
}
