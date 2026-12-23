import { authFetch } from './http'
import type { AuthUser } from './auth'

export type CompanyStatus = 'active' | 'stopped'

export type Company = {
  id: string
  name: string
  logo_data_url?: string | null
  status: CompanyStatus
  is_active: boolean
  user_count: number
  created_at?: string | null
}

export type CompanyUser = AuthUser & {
  employee_id?: string | null
  job_title?: string | null
  user_type?: string | null
  company_id?: string | null
  company_name?: string | null
}

async function readError(response: Response, fallback: string): Promise<string> {
  try {
    const payload = (await response.json()) as { detail?: string }
    return payload.detail || fallback
  } catch {
    return fallback
  }
}

export type PlatformOverview = {
  companies: { total: number; active: number; stopped: number; users: number }
  documents: { projects: number; folders: number; files: number; versions: number }
  resources: {
    events: number
    ai: { calls: number; tokens: number; cost_usd: number }
    ocr: { calls: number; pages: number; cost_usd: number }
    blob_storage: { files: number; size_bytes: number; cost_usd: number }
    mongodb: { documents: number; size_bytes: number; cost_usd: number }
    vector_search: {
      indexed_files: number
      indexed_chunks: number
      queries: number
      cost_usd: number
    }
  }
  cost: { total_estimated_usd: number }
  company_rows: Array<{
    id: string
    name: string
    status: string
    is_active: boolean
    user_count: number
    file_count: number
    storage_bytes: number
    resource_events: number
    estimated_cost_usd: number
  }>
}

export async function getPlatformOverview(): Promise<PlatformOverview> {
  const response = await authFetch('/api/admin/companies/overview')
  if (!response.ok) throw new Error(await readError(response, 'Unable to load workspace overview.'))
  const payload = (await response.json()) as { overview: PlatformOverview }
  return payload.overview
}

export async function listCompanies(): Promise<Company[]> {
  const response = await authFetch('/api/admin/companies')
  if (!response.ok) throw new Error(await readError(response, 'Unable to load companies.'))
  const payload = (await response.json()) as { items: Company[] }
  return payload.items || []
}

export async function getCompany(companyId: string): Promise<Company> {
  const response = await authFetch(`/api/admin/companies/${encodeURIComponent(companyId)}`)
  if (!response.ok) throw new Error(await readError(response, 'Unable to load company details.'))
  const payload = (await response.json()) as { company: Company }
  return payload.company
}

export async function createCompany(input: { name: string; logo?: File | null }): Promise<Company> {
  const formData = new FormData()
  formData.append('name', input.name.trim())
  if (input.logo) {
    formData.append('logo', input.logo)
  }
  const response = await authFetch('/api/admin/companies', {
    method: 'POST',
    body: formData,
  })
  if (!response.ok) throw new Error(await readError(response, 'Unable to create company.'))
  const payload = (await response.json()) as { company: Company }
  return payload.company
}

export async function updateCompany(
  companyId: string,
  input: { name: string; logo?: File | null; removeLogo?: boolean },
): Promise<Company> {
  const formData = new FormData()
  formData.append('name', input.name.trim())
  if (input.removeLogo) {
    formData.append('remove_logo', 'true')
  }
  if (input.logo) {
    formData.append('logo', input.logo)
  }
  const response = await authFetch(`/api/admin/companies/${encodeURIComponent(companyId)}`, {
    method: 'PATCH',
    body: formData,
  })
  if (!response.ok) throw new Error(await readError(response, 'Unable to update company.'))
  const payload = (await response.json()) as { company: Company }
  return payload.company
}

export async function updateCompanyStatus(
  companyId: string,
  status: CompanyStatus,
): Promise<Company> {
  const response = await authFetch(
    `/api/admin/companies/${encodeURIComponent(companyId)}/status`,
    {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    },
  )
  if (!response.ok) throw new Error(await readError(response, 'Unable to update company status.'))
  const payload = (await response.json()) as { company: Company }
  return payload.company
}

export async function deleteCompany(companyId: string): Promise<void> {
  const response = await authFetch(`/api/admin/companies/${encodeURIComponent(companyId)}`, {
    method: 'DELETE',
  })
  if (!response.ok) throw new Error(await readError(response, 'Unable to delete company.'))
}

export async function listCompanyUsers(companyId: string): Promise<CompanyUser[]> {
  const response = await authFetch(
    `/api/admin/companies/${encodeURIComponent(companyId)}/users`,
  )
  if (!response.ok) throw new Error(await readError(response, 'Unable to load company users.'))
  const payload = (await response.json()) as { items: CompanyUser[] }
  return payload.items || []
}

export async function createCompanyUser(
  companyId: string,
  input: {
    employee_id: string
    name: string
    email: string
    password: string
    job_title?: string
    user_type?: string
  },
): Promise<CompanyUser> {
  const response = await authFetch(
    `/api/admin/companies/${encodeURIComponent(companyId)}/users`,
    {
      method: 'POST',
      body: JSON.stringify(input),
    },
  )
  if (!response.ok) throw new Error(await readError(response, 'Unable to add user to company.'))
  const payload = (await response.json()) as { user: CompanyUser }
  return payload.user
}

export async function updateCompanyUser(
  companyId: string,
  userId: string,
  input: {
    employee_id?: string
    name?: string
    email?: string
    job_title?: string
    user_type?: string
    password?: string
  },
): Promise<CompanyUser> {
  const response = await authFetch(
    `/api/admin/companies/${encodeURIComponent(companyId)}/users/${encodeURIComponent(userId)}`,
    {
      method: 'PATCH',
      body: JSON.stringify(input),
    },
  )
  if (!response.ok) throw new Error(await readError(response, 'Unable to update employee.'))
  const payload = (await response.json()) as { user: CompanyUser }
  return payload.user
}

export async function deleteCompanyUser(companyId: string, userId: string): Promise<void> {
  const response = await authFetch(
    `/api/admin/companies/${encodeURIComponent(companyId)}/users/${encodeURIComponent(userId)}`,
    {
      method: 'DELETE',
    },
  )
  if (!response.ok) throw new Error(await readError(response, 'Unable to delete company user.'))
}

export async function listWorkspaceUsers(): Promise<{
  company: Company
  items: CompanyUser[]
}> {
  const response = await authFetch('/api/workspace/users')
  if (!response.ok) throw new Error(await readError(response, 'Unable to load company users.'))
  const payload = (await response.json()) as { company: Company; items: CompanyUser[] }
  return { company: payload.company, items: payload.items || [] }
}

export async function createWorkspaceUser(input: {
  employee_id: string
  name: string
  email: string
  password: string
  job_title?: string
}): Promise<CompanyUser> {
  const response = await authFetch('/api/workspace/users', {
    method: 'POST',
    body: JSON.stringify({ ...input, user_type: 'Standard User' }),
  })
  if (!response.ok) throw new Error(await readError(response, 'Unable to create user.'))
  const payload = (await response.json()) as { user: CompanyUser }
  return payload.user
}

export async function updateWorkspaceUser(
  userId: string,
  input: {
    employee_id?: string
    name?: string
    email?: string
    job_title?: string
    password?: string
  },
): Promise<CompanyUser> {
  const response = await authFetch(`/api/workspace/users/${encodeURIComponent(userId)}`, {
    method: 'PATCH',
    body: JSON.stringify({ ...input, user_type: 'Standard User' }),
  })
  if (!response.ok) throw new Error(await readError(response, 'Unable to update user.'))
  const payload = (await response.json()) as { user: CompanyUser }
  return payload.user
}

export async function deleteWorkspaceUser(userId: string): Promise<void> {
  const response = await authFetch(`/api/workspace/users/${encodeURIComponent(userId)}`, {
    method: 'DELETE',
  })
  if (!response.ok) throw new Error(await readError(response, 'Unable to delete user.'))
}

export type CompanyTokenBucket = {
  calls: number
  prompt_tokens: number
  completion_tokens: number
  total_tokens: number
  cost_usd: number
}

export type UsageSlice = { name: string; value: number }

export type UsageTimelinePoint = {
  date: string
  ai_cost: number
  ocr_cost: number
  search_cost: number
  extraction_tokens: number
  chat_tokens: number
  embedding_tokens: number
  uploads: number
}

export type CompanyUsage = {
  company_id: string
  company_name: string
  range: { start: string | null; end: string | null; granularity: 'day' | 'month' }
  summary: {
    total_estimated_cost_usd: number
    total_ai_tokens: number
    total_ai_cost_usd: number
    blob_bytes: number
    mongo_bytes: number
    indexed_chunks: number
    ocr_pages: number
  }
  ai_tokens: {
    extraction: CompanyTokenBucket
    chatbot: CompanyTokenBucket
    embeddings: CompanyTokenBucket
  }
  resources: {
    ai: { total_tokens: number; cost_usd: number; breakdown: UsageSlice[]; secondary: UsageSlice[] }
    mongodb: { documents: number; size_bytes: number; cost_usd: number; breakdown: UsageSlice[] }
    blob_storage: {
      files: number
      versions: number
      size_bytes: number
      cost_usd: number
      breakdown: UsageSlice[]
      secondary: UsageSlice[]
    }
    vector_search: {
      indexed_files: number
      indexed_chunks: number
      queries: number
      cost_usd: number
      breakdown: UsageSlice[]
      secondary: UsageSlice[]
    }
    ocr: { calls: number; pages: number; cost_usd: number; breakdown: UsageSlice[] }
  }
  timeline: UsageTimelinePoint[]
  recent_activity: Array<{
    id: string
    category: string
    total_tokens: number
    pages: number
    queries: number
    detail: string
    estimated_cost_usd: number
    created_at?: string | null
  }>
}

export async function getCompanyUsage(
  companyId: string,
  range: { start?: string; end?: string } = {},
): Promise<CompanyUsage> {
  const params = new URLSearchParams()
  if (range.start) params.set('start', range.start)
  if (range.end) params.set('end', range.end)
  const query = params.toString()
  const response = await authFetch(
    `/api/admin/companies/${encodeURIComponent(companyId)}/usage${query ? `?${query}` : ''}`,
  )
  if (!response.ok) {
    throw new Error(await readError(response, 'Unable to load company usage.'))
  }
  const payload = (await response.json()) as { usage: CompanyUsage }
  return payload.usage
}

export type WorkspaceOverview = {
  company: { id: string; name: string }
  projects: number
  folders: number
  files: number
  storage_bytes: number
  members: { total: number; active: number }
  workflows: number
  approvals: { total: number; pending: number }
  project_rows: Array<{
    id: string
    name: string
    folders: number
    files: number
    storage_bytes: number
  }>
}

export async function getWorkspaceOverview(): Promise<WorkspaceOverview> {
  const response = await authFetch('/api/workspace/users/overview')
  if (!response.ok) {
    throw new Error(await readError(response, 'Unable to load workspace overview.'))
  }
  return (await response.json()) as WorkspaceOverview
}
