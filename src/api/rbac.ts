import type { ReadWriteAccess } from './auth'
import { authFetch } from './http'

export type RbacUser = {
  id: string
  name: string
  email: string
  user_type: string
}

export type RbacTool = {
  key: string
  name: string
  access: Record<string, boolean>
}

export type RbacProject = {
  id: string
  name: string
  access: Record<string, ReadWriteAccess>
}

export type RbacOverview = {
  users: RbacUser[]
  tools: RbacTool[]
  projects: RbacProject[]
  workflow: Record<string, ReadWriteAccess>
  ai: Record<string, boolean>
}

async function readError(response: Response, fallback: string): Promise<string> {
  try {
    const payload = (await response.json()) as { detail?: string }
    return payload.detail || fallback
  } catch {
    return fallback
  }
}

export async function getRbacOverview(): Promise<RbacOverview> {
  const response = await authFetch('/api/workspace/rbac')
  if (!response.ok) throw new Error(await readError(response, 'Unable to load access settings.'))
  return response.json() as Promise<RbacOverview>
}

export async function saveToolAccess(
  toolKey: string,
  access: Record<string, boolean>,
): Promise<void> {
  const response = await authFetch(`/api/workspace/rbac/tools/${encodeURIComponent(toolKey)}`, {
    method: 'PUT',
    body: JSON.stringify({ access }),
  })
  if (!response.ok) throw new Error(await readError(response, 'Unable to save tool access.'))
}

export async function saveProjectAccess(
  projectId: string,
  access: Record<string, ReadWriteAccess>,
): Promise<void> {
  const response = await authFetch(
    `/api/workspace/rbac/projects/${encodeURIComponent(projectId)}`,
    {
      method: 'PUT',
      body: JSON.stringify({ access }),
    },
  )
  if (!response.ok) throw new Error(await readError(response, 'Unable to save project access.'))
}

export async function saveAiAccess(access: Record<string, boolean>): Promise<void> {
  const response = await authFetch('/api/workspace/rbac/ai', {
    method: 'PUT',
    body: JSON.stringify({ access }),
  })
  if (!response.ok) throw new Error(await readError(response, 'Unable to save AI access.'))
}

export async function saveWorkflowAccess(access: Record<string, ReadWriteAccess>): Promise<void> {
  const response = await authFetch('/api/workspace/rbac/workflow', {
    method: 'PUT',
    body: JSON.stringify({ access }),
  })
  if (!response.ok) throw new Error(await readError(response, 'Unable to save workflow access.'))
}
