import { authFetch } from './http'

export type DmsProject = {
  id: string
  name: string
  description: string
  folder_count: number
  file_count: number
  created_by_name: string
  created_at?: string | null
  access: { read: boolean; write: boolean }
}

export type DmsAiField = {
  name: string
  hint: string
}

export type DmsAiConfig = {
  description: string
  fields: DmsAiField[]
  updated_by_name: string
  updated_at?: string | null
}

export type DmsAiFieldResult = {
  name: string
  value: string
  evidence: string
  confidence: number
}

export type DmsAiExtraction = {
  status: 'pending' | 'processing' | 'completed' | 'failed'
  version: string
  fields: DmsAiFieldResult[]
  error: string
  updated_at?: string | null
  saved?: boolean
  saved_at?: string | null
  saved_by_name?: string | null
  approval_status?: string
  rejection_reason?: string
}

export type DmsFolder = {
  id: string
  project_id: string
  parent_id?: string | null
  is_root?: boolean
  name: string
  file_count: number
  created_at?: string | null
  ai_config?: DmsAiConfig | null
}

export type DmsFileVersion = {
  version: string
  name: string
  content_type: string
  size_bytes: number
  uploaded_by_name: string
  created_at?: string | null
}

export type DmsFile = {
  id: string
  project_id: string
  folder_id: string
  folder_name: string
  name: string
  version: string
  versions: DmsFileVersion[]
  ai_extraction?: DmsAiExtraction | null
  has_workflow?: boolean
  upload_status?: 'pending_approval' | 'approved' | 'rejected' | ''
  content_type: string
  size_bytes: number
  uploaded_by_name: string
  created_at?: string | null
}

async function readError(response: Response, fallback: string): Promise<string> {
  try {
    const payload = (await response.json()) as { detail?: string }
    return payload.detail || fallback
  } catch {
    return fallback
  }
}

export async function listProjects(): Promise<DmsProject[]> {
  const response = await authFetch('/api/dms/projects')
  if (!response.ok) throw new Error(await readError(response, 'Unable to load projects.'))
  const payload = (await response.json()) as { items: DmsProject[] }
  return payload.items || []
}

export async function createProject(input: {
  name: string
  description?: string
}): Promise<DmsProject> {
  const response = await authFetch('/api/dms/projects', {
    method: 'POST',
    body: JSON.stringify(input),
  })
  if (!response.ok) throw new Error(await readError(response, 'Unable to create project.'))
  const payload = (await response.json()) as { project: DmsProject }
  return payload.project
}

export async function deleteProject(projectId: string): Promise<void> {
  const response = await authFetch(`/api/dms/projects/${encodeURIComponent(projectId)}`, {
    method: 'DELETE',
  })
  if (!response.ok) throw new Error(await readError(response, 'Unable to delete project.'))
}

export async function listFolders(projectId: string): Promise<DmsFolder[]> {
  const response = await authFetch(
    `/api/dms/projects/${encodeURIComponent(projectId)}/folders`,
  )
  if (!response.ok) throw new Error(await readError(response, 'Unable to load folders.'))
  const payload = (await response.json()) as { items: DmsFolder[] }
  return payload.items || []
}

export async function createFolder(
  projectId: string,
  name: string,
  parentId?: string | null,
): Promise<DmsFolder> {
  const response = await authFetch(
    `/api/dms/projects/${encodeURIComponent(projectId)}/folders`,
    {
      method: 'POST',
      body: JSON.stringify({ name, parent_id: parentId || null }),
    },
  )
  if (!response.ok) throw new Error(await readError(response, 'Unable to create folder.'))
  const payload = (await response.json()) as { folder: DmsFolder }
  return payload.folder
}

export async function deleteFolder(projectId: string, folderId: string): Promise<void> {
  const response = await authFetch(
    `/api/dms/projects/${encodeURIComponent(projectId)}/folders/${encodeURIComponent(folderId)}`,
    { method: 'DELETE' },
  )
  if (!response.ok) throw new Error(await readError(response, 'Unable to delete folder.'))
}

export async function listFiles(projectId: string, folderId?: string | null): Promise<DmsFile[]> {
  const qs = folderId ? `?folder_id=${encodeURIComponent(folderId)}` : ''
  const response = await authFetch(
    `/api/dms/projects/${encodeURIComponent(projectId)}/files${qs}`,
  )
  if (!response.ok) throw new Error(await readError(response, 'Unable to load files.'))
  const payload = (await response.json()) as { items: DmsFile[] }
  return payload.items || []
}

export async function uploadFiles(
  projectId: string,
  folderId: string,
  files: File[],
): Promise<DmsFile[]> {
  const formData = new FormData()
  formData.append('folder_id', folderId)
  for (const file of files) {
    formData.append('files', file)
  }
  const response = await authFetch(
    `/api/dms/projects/${encodeURIComponent(projectId)}/upload`,
    {
      method: 'POST',
      body: formData,
    },
  )
  if (!response.ok) throw new Error(await readError(response, 'Unable to upload files.'))
  const payload = (await response.json()) as { items: DmsFile[] }
  return payload.items || []
}

export async function uploadFileVersion(fileId: string, file: File): Promise<DmsFile> {
  const formData = new FormData()
  formData.append('file', file)
  const response = await authFetch(
    `/api/dms/files/${encodeURIComponent(fileId)}/versions`,
    {
      method: 'POST',
      body: formData,
    },
  )
  if (!response.ok) throw new Error(await readError(response, 'Unable to update file version.'))
  const payload = (await response.json()) as { item: DmsFile }
  return payload.item
}

export async function fetchFilePreviewBlob(
  fileId: string,
  version?: string,
): Promise<{ blob: Blob; contentType: string }> {
  const qs = version ? `?version=${encodeURIComponent(version)}` : ''
  const response = await authFetch(`/api/dms/files/${encodeURIComponent(fileId)}/view${qs}`)
  if (!response.ok) throw new Error(await readError(response, 'Unable to preview file.'))
  const blob = await response.blob()
  return { blob, contentType: response.headers.get('content-type') || blob.type || '' }
}

export async function downloadFile(
  fileId: string,
  filename: string,
  version?: string,
): Promise<void> {
  const qs = version ? `?version=${encodeURIComponent(version)}` : ''
  const response = await authFetch(`/api/dms/files/${encodeURIComponent(fileId)}/download${qs}`)
  if (!response.ok) throw new Error(await readError(response, 'Unable to download file.'))
  const blob = await response.blob()
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}

export async function saveFolderAiConfig(
  projectId: string,
  folderId: string,
  input: { description: string; fields: DmsAiField[]; reprocess_existing: boolean },
): Promise<{ folder: DmsFolder; queued: number }> {
  const response = await authFetch(
    `/api/dms/projects/${encodeURIComponent(projectId)}/folders/${encodeURIComponent(folderId)}/ai`,
    { method: 'PUT', body: JSON.stringify(input) },
  )
  if (!response.ok) throw new Error(await readError(response, 'Unable to save AI settings.'))
  return response.json() as Promise<{ folder: DmsFolder; queued: number }>
}

export async function clearFolderAiConfig(projectId: string, folderId: string): Promise<DmsFolder> {
  const response = await authFetch(
    `/api/dms/projects/${encodeURIComponent(projectId)}/folders/${encodeURIComponent(folderId)}/ai`,
    { method: 'DELETE' },
  )
  if (!response.ok) throw new Error(await readError(response, 'Unable to remove AI settings.'))
  const payload = (await response.json()) as { folder: DmsFolder }
  return payload.folder
}

export async function runFileExtraction(fileId: string): Promise<DmsFile> {
  const response = await authFetch(`/api/dms/files/${encodeURIComponent(fileId)}/extract`, {
    method: 'POST',
  })
  if (!response.ok) throw new Error(await readError(response, 'Unable to start AI extraction.'))
  const payload = (await response.json()) as { item: DmsFile }
  return payload.item
}

export type FolderChatSource = { file_id: string; file_name: string }

export type FolderChatResponse = {
  answer: string
  sources: FolderChatSource[]
}

export async function askFolderQuestion(
  projectId: string,
  folderId: string,
  question: string,
  history: Array<{ role: 'user' | 'assistant'; content: string }>,
): Promise<FolderChatResponse> {
  const response = await authFetch(
    `/api/dms/projects/${encodeURIComponent(projectId)}/folders/${encodeURIComponent(folderId)}/chat`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question, history }),
    },
  )
  if (!response.ok) throw new Error(await readError(response, 'The assistant could not answer right now.'))
  return (await response.json()) as FolderChatResponse
}

export async function saveFileExtraction(
  fileId: string,
  fields: Array<{ name: string; value: string }>,
): Promise<DmsFile> {
  const response = await authFetch(`/api/dms/files/${encodeURIComponent(fileId)}/ai-data`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ fields }),
  })
  if (!response.ok) throw new Error(await readError(response, 'Unable to save extracted data.'))
  const payload = (await response.json()) as { item: DmsFile }
  return payload.item
}

export async function deleteFile(fileId: string): Promise<void> {
  const response = await authFetch(`/api/dms/files/${encodeURIComponent(fileId)}`, {
    method: 'DELETE',
  })
  if (!response.ok) throw new Error(await readError(response, 'Unable to delete file.'))
}
