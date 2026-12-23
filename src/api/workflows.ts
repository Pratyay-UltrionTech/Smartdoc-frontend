import { authFetch } from './http'

export type WorkflowType = 'ai_extraction' | 'folder_upload'

export type WorkflowLevel = {
  level: number
  name: string
  approver_id: string
  approver_name: string
  approver: string
}

export type Workflow = {
  id: string
  name: string
  description: string
  workflow_type: WorkflowType
  project_id: string
  project_name: string
  folder_id: string
  folder_name: string
  levels: WorkflowLevel[]
  level_count: number
  created_by_name: string
  created_at?: string | null
}

export type WorkflowApprover = {
  id: string
  name: string
  email: string
  user_type: string
  read: boolean
  write: boolean
}

async function readError(response: Response, fallback: string): Promise<string> {
  try {
    const body = (await response.json()) as { detail?: string }
    if (body?.detail) return body.detail
  } catch {
    // ignore
  }
  return fallback
}

export async function listWorkflows(): Promise<Workflow[]> {
  const response = await authFetch('/api/workspace/workflows')
  if (!response.ok) throw new Error(await readError(response, 'Unable to load workflows.'))
  const payload = (await response.json()) as { items: Workflow[] }
  return payload.items || []
}

export async function listProjectApprovers(projectId: string): Promise<WorkflowApprover[]> {
  const response = await authFetch(
    `/api/workspace/workflows/projects/${encodeURIComponent(projectId)}/approvers`,
  )
  if (!response.ok) throw new Error(await readError(response, 'Unable to load project approvers.'))
  const payload = (await response.json()) as { items: WorkflowApprover[] }
  return payload.items || []
}

export async function createWorkflow(input: {
  name: string
  description?: string
  workflow_type: WorkflowType
  project_id: string
  folder_id: string
  levels: Array<{ name: string; approver_id: string; approver_name?: string }>
}): Promise<Workflow> {
  const response = await authFetch('/api/workspace/workflows', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  })
  if (!response.ok) throw new Error(await readError(response, 'Unable to create workflow.'))
  const payload = (await response.json()) as { item: Workflow }
  return payload.item
}

export async function updateWorkflow(
  workflowId: string,
  input: {
    name: string
    description?: string
    workflow_type: WorkflowType
    project_id: string
    folder_id: string
    levels: Array<{ name: string; approver_id: string; approver_name?: string }>
  },
): Promise<Workflow> {
  const response = await authFetch(`/api/workspace/workflows/${encodeURIComponent(workflowId)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  })
  if (!response.ok) throw new Error(await readError(response, 'Unable to update workflow.'))
  const payload = (await response.json()) as { item: Workflow }
  return payload.item
}

export async function deleteWorkflow(workflowId: string): Promise<void> {
  const response = await authFetch(`/api/workspace/workflows/${encodeURIComponent(workflowId)}`, {
    method: 'DELETE',
  })
  if (!response.ok) throw new Error(await readError(response, 'Unable to delete workflow.'))
}
