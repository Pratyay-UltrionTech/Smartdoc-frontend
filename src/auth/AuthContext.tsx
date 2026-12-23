import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import {
  fetchMe,
  hasStoredSession,
  login as apiLogin,
  logout as apiLogout,
  type AuthUser,
  type ReadWriteAccess,
} from '../api/auth'

type AuthContextValue = {
  user: AuthUser | null
  loading: boolean
  isAdmin: boolean
  isClientAdmin: boolean
  isCompanyUser: boolean
  canUseTool: (toolKey: string) => boolean
  workflowAccess: ReadWriteAccess
  canConfigureAi: boolean
  login: (email: string, password: string) => Promise<void>
  logout: () => void
  refresh: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

const FULL_ACCESS: ReadWriteAccess = { read: true, write: true }

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null)
  const [loading, setLoading] = useState(true)

  const refresh = useCallback(async () => {
    if (!hasStoredSession()) {
      setUser(null)
      setLoading(false)
      return
    }
    try {
      const me = await fetchMe()
      setUser(me)
    } catch {
      apiLogout()
      setUser(null)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void refresh()
  }, [refresh])

  const login = useCallback(async (email: string, password: string) => {
    const result = await apiLogin(email, password)
    try {
      setUser(await fetchMe())
    } catch {
      setUser(result.user)
    }
  }, [])

  const logout = useCallback(() => {
    apiLogout()
    setUser(null)
  }, [])

  const value = useMemo<AuthContextValue>(() => {
    const access = user?.access
    const restricted = Boolean(access?.restricted)
    const allowedTools = new Set(access?.tools || [])
    return {
      user,
      loading,
      isAdmin: user?.role === 'admin',
      isClientAdmin: user?.user_type === 'Client Admin',
      isCompanyUser: Boolean(user?.company_id) && user?.role !== 'admin',
      canUseTool: (toolKey: string) => !restricted || allowedTools.has(toolKey),
      workflowAccess: restricted ? access?.workflow || { read: false, write: false } : FULL_ACCESS,
      canConfigureAi: restricted ? Boolean(access?.ai_config) : Boolean(user),
      login,
      logout,
      refresh,
    }
  }, [user, loading, login, logout, refresh])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
