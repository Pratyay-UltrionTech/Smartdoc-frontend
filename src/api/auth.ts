import { apiUrl, authFetch, getAccessToken, setAccessToken } from './http'

export type UserRole = 'admin' | 'member'

export type ReadWriteAccess = {
  read: boolean
  write: boolean
}

export type UserAccess = {
  restricted: boolean
  tools: string[]
  workflow: ReadWriteAccess
  ai_config: boolean
}

export type AuthUser = {
  id: string
  email: string
  name: string
  role: UserRole
  user_type?: string | null
  company_id?: string | null
  company_name?: string | null
  created_at?: string | null
  access?: UserAccess
}

export type LoginResponse = {
  access_token: string
  token_type: string
  user: AuthUser
}

async function readError(response: Response, fallback: string): Promise<string> {
  try {
    const payload = (await response.json()) as { detail?: string }
    return payload.detail || fallback
  } catch {
    return fallback
  }
}

export async function login(email: string, password: string): Promise<LoginResponse> {
  const response = await fetch(apiUrl('/api/auth/login'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  })
  if (!response.ok) throw new Error(await readError(response, 'Login failed.'))
  const payload = (await response.json()) as LoginResponse
  setAccessToken(payload.access_token)
  return payload
}

export function logout() {
  setAccessToken(null)
}

export async function fetchMe(): Promise<AuthUser> {
  const response = await authFetch('/api/auth/me')
  if (!response.ok) throw new Error(await readError(response, 'Unable to load profile.'))
  return response.json() as Promise<AuthUser>
}

export async function listMembers(): Promise<AuthUser[]> {
  const response = await authFetch('/api/admin/members')
  if (!response.ok) throw new Error(await readError(response, 'Unable to load members.'))
  const payload = (await response.json()) as { items: AuthUser[] }
  return payload.items || []
}

export async function createMember(input: {
  email: string
  password: string
  name?: string
}): Promise<AuthUser> {
  const response = await authFetch('/api/admin/members', {
    method: 'POST',
    body: JSON.stringify(input),
  })
  if (!response.ok) throw new Error(await readError(response, 'Unable to create member.'))
  const payload = (await response.json()) as { user: AuthUser }
  return payload.user
}

export async function deleteMember(id: string): Promise<void> {
  const response = await authFetch(`/api/admin/members/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  })
  if (!response.ok) throw new Error(await readError(response, 'Unable to delete member.'))
}

export function hasStoredSession(): boolean {
  return Boolean(getAccessToken())
}
