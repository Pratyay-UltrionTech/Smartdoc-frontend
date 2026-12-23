import { authFetch } from './http'
import type { DmsAiFieldResult } from './dms'

export type ApprovalLevel = {
  level: number
  name: string
  approver_id: string
  approver_name: string
  status: 'pending' | 'approved' | 'rejected'
  acted_at?: string | null
  comment: string
}

export type ApprovalItem = {
  id: string
  approval_type: 'ai_extraction' | 'folder_upload'
  workflow_id: string
  workflow_name: string
  project_id: string
  project_name: string
  folder_id: string
  folder_name: string
  file_id: string
  file_name: string
  file_version: string
  fields: DmsAiFieldResult[]
  levels: ApprovalLevel[]
  current_level: number
  my_level?: number | null
  status: 'pending' | 'approved' | 'rejected'
  can_act: boolean
  submitted_by_name: string
  submitted_at?: string | null
  updated_at?: string | null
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

export async function listMyApprovals(): Promise<ApprovalItem[]> {
  const response = await authFetch('/api/workspace/approvals')
  if (!response.ok) throw new Error(await readError(response, 'Unable to load approvals.'))
  const payload = (await response.json()) as { items: ApprovalItem[] }
  return payload.items || []
}

export async function getApproval(approvalId: string): Promise<ApprovalItem> {
  const response = await authFetch(`/api/workspace/approvals/${encodeURIComponent(approvalId)}`)
  if (!response.ok) throw new Error(await readError(response, 'Unable to load approval details.'))
  const payload = (await response.json()) as { item: ApprovalItem }
  return payload.item
}

export async function decideApproval(
  approvalId: string,
  decision: 'approve' | 'reject',
  comment = '',
  fields?: Array<{ name: string; value: string }>,
): Promise<ApprovalItem> {
  const response = await authFetch(
    `/api/workspace/approvals/${encodeURIComponent(approvalId)}/decision`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ decision, comment, ...(fields ? { fields } : {}) }),
    },
  )
  if (!response.ok) throw new Error(await readError(response, 'Unable to submit decision.'))
  const payload = (await response.json()) as { item: ApprovalItem }
  return payload.item
}
