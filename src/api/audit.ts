/** API client for Audit Trail. */

import { authFetch } from './http'

export type AuditLogItem = {
  id: string
  timestamp: string
  user_id: string
  user_email: string
  module: string
  action: string
  document_name: string | null
  status: string
  details: Record<string, unknown>
}

export type AuditLogsResponse = {
  items: AuditLogItem[]
  total: number
}

export type AuditSummary = {
  total_events: number
  uploads: number
  comparisons: number
  logins: number
  pii_scans: number
}

export const AUDIT_ACTIONS = [
  'LOGIN',
  'CREATE_MEMBER',
  'DELETE_MEMBER',
  'UPLOAD',
  'ANALYZE',
  'SAVE',
  'TYPE_DETECTION',
  'EXTRACTION',
  'MULTI_DOC_UPLOAD',
  'CHAT',
  'COMPARE',
  'PII_SCAN',
  'BATCH_JOB_CREATED',
  'BATCH_JOB_UPDATED',
  'BATCH_JOB_DELETED',
  'BATCH_JOB_EXECUTED',
  'BATCH_FILE_UPLOADED',
  'BATCH_FILE_EXTRACTED',
  'BATCH_FILE_DELETED',
] as const

export const AUDIT_MODULES = [
  'Authentication',
  'Admin',
  'Document Intelligence',
  'Universal Document Intelligence',
  'Multi Document Q&A',
  'Compare',
  'PII & PHI Detector',
  'Batch Processing',
] as const

async function readError(response: Response, fallback: string): Promise<string> {
  try {
    const body = (await response.json()) as { detail?: string }
    if (typeof body.detail === 'string' && body.detail.trim()) return body.detail
  } catch {
    // ignore
  }
  return fallback
}

export async function fetchAuditSummary(): Promise<AuditSummary> {
  const response = await authFetch('/api/audit/summary')
  if (!response.ok) {
    throw new Error(await readError(response, 'Failed to load audit summary.'))
  }
  return (await response.json()) as AuditSummary
}

export async function fetchAuditLogs(params: {
  page: number
  limit: number
  action?: string
  module?: string
}): Promise<AuditLogsResponse> {
  const query = new URLSearchParams()
  query.set('page', String(params.page))
  query.set('limit', String(params.limit))
  if (params.action) query.set('action', params.action)
  if (params.module) query.set('module', params.module)

  const response = await authFetch(`/api/audit/logs?${query.toString()}`)
  if (!response.ok) {
    throw new Error(await readError(response, 'Failed to load audit logs.'))
  }
  return (await response.json()) as AuditLogsResponse
}
