import type { ChangeEvent, DragEvent, FormEvent, ReactNode } from 'react'
import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import {
  createFolder,
  createProject,
  deleteFile,
  deleteFolder,
  deleteProject,
  downloadFile,
  fetchFilePreviewBlob,
  listFiles,
  listFolders,
  listProjects,
  runFileExtraction,
  uploadFileVersion,
  uploadFiles,
  type DmsFile,
  type DmsFolder,
  type DmsProject,
} from '../api/dms'
import { useAuth } from '../auth/AuthContext'
import { useConfirm } from '../components/ConfirmDialog'
import {
  AiDataModal,
  AiStatusPill,
  FolderAiButton,
  FolderAiConfigModal,
  isExtractionRunning,
} from '../components/dms/FolderAi'
import FolderChatbot from '../components/dms/FolderChatbot'

function formatDate(value?: string | null): string {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export default function ProjectsPage() {
  const { isClientAdmin, isCompanyUser, canConfigureAi } = useAuth()
  const confirm = useConfirm()
  const navigate = useNavigate()
  const canManageProjects = isClientAdmin || !isCompanyUser
  const searchId = useId()
  const fileInputRef = useRef<HTMLInputElement>(null)

  const [projects, setProjects] = useState<DmsProject[]>([])
  const [loadingProjects, setLoadingProjects] = useState(true)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')

  const [activeProject, setActiveProject] = useState<DmsProject | null>(null)
  const [folders, setFolders] = useState<DmsFolder[]>([])
  const [activeFolderId, setActiveFolderId] = useState<string | null>(null)
  const [files, setFiles] = useState<DmsFile[]>([])
  const [loadingWorkspace, setLoadingWorkspace] = useState(false)

  // New Project modal
  const [projectModalOpen, setProjectModalOpen] = useState(false)
  const [projectName, setProjectName] = useState('')
  const [projectDesc, setProjectDesc] = useState('')
  const [savingProject, setSavingProject] = useState(false)
  const [projectFormError, setProjectFormError] = useState('')

  // New Folder modal (inline subfolder creation)
  const [folderModalOpen, setFolderModalOpen] = useState(false)
  const [parentFolder, setParentFolder] = useState<DmsFolder | null>(null)
  const [folderName, setFolderName] = useState('')
  const [savingFolder, setSavingFolder] = useState(false)
  const [folderFormError, setFolderFormError] = useState('')
  const [collapsedFolders, setCollapsedFolders] = useState<Record<string, boolean>>({})
  const [foldersPanelCollapsed, setFoldersPanelCollapsed] = useState(false)

  // Global Upload modal
  const [uploadModalOpen, setUploadModalOpen] = useState(false)
  const [uploadProjectId, setUploadProjectId] = useState('')
  const [uploadFolders, setUploadFolders] = useState<DmsFolder[]>([])
  const [loadingUploadFolders, setLoadingUploadFolders] = useState(false)
  const [uploadFolderId, setUploadFolderId] = useState('')
  const [selectedFiles, setSelectedFiles] = useState<File[]>([])
  const [dragging, setDragging] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [uploadError, setUploadError] = useState('')

  // File versioning: per-row selected version, View modal, Update Version modal
  const [selectedVersions, setSelectedVersions] = useState<Record<string, string>>({})

  const [viewFile, setViewFile] = useState<DmsFile | null>(null)
  const [viewVersion, setViewVersion] = useState('')
  const [viewUrl, setViewUrl] = useState<string | null>(null)
  const [viewContentType, setViewContentType] = useState('')
  const [loadingView, setLoadingView] = useState(false)
  const [viewError, setViewError] = useState('')

  const [updateTargetFile, setUpdateTargetFile] = useState<DmsFile | null>(null)
  const [updatePickedFile, setUpdatePickedFile] = useState<File | null>(null)
  const [updatingVersion, setUpdatingVersion] = useState(false)
  const [updateError, setUpdateError] = useState('')
  const updateInputRef = useRef<HTMLInputElement>(null)

  const canWrite = activeProject?.access?.write ?? true
  const writableProjects = useMemo(
    () => projects.filter((p) => p.access?.write ?? true),
    [projects],
  )

  const [aiConfigFolder, setAiConfigFolder] = useState<DmsFolder | null>(null)
  const [aiDataFileId, setAiDataFileId] = useState<string | null>(null)
  const [rerunningAi, setRerunningAi] = useState(false)
  const [aiNotice, setAiNotice] = useState('')

  const activeFolder = folders.find((f) => f.id === activeFolderId) || null
  const showAiColumn = Boolean(activeFolder?.ai_config) || files.some((f) => f.ai_extraction)
  const showUploadStatusColumn = files.some((f) => Boolean(f.upload_status))
  const aiDataFile = files.find((f) => f.id === aiDataFileId) || null
  const extractionRunning = files.some((f) => isExtractionRunning(f.ai_extraction))

  useEffect(() => {
    if (!activeProject || !extractionRunning) return
    const projectId = activeProject.id
    const folderId = activeFolderId
    const timer = window.setInterval(() => {
      listFiles(projectId, folderId)
        .then(setFiles)
        .catch(() => undefined)
    }, 4000)
    return () => window.clearInterval(timer)
  }, [activeProject, activeFolderId, extractionRunning])

  useEffect(() => {
    if (!aiNotice) return
    const timer = window.setTimeout(() => setAiNotice(''), 4000)
    return () => window.clearTimeout(timer)
  }, [aiNotice])

  function onAiConfigSaved(updated: DmsFolder, queued: number) {
    setFolders((prev) => prev.map((f) => (f.id === updated.id ? updated : f)))
    setAiConfigFolder(null)
    setAiNotice(
      !updated.ai_config
        ? `AI removed from ${updated.name}.`
        : queued
          ? `AI saved for ${updated.name}. Extracting ${queued} existing ${queued === 1 ? 'file' : 'files'}…`
          : `AI saved for ${updated.name}. New uploads will be extracted automatically.`,
    )
    if (activeProject && queued) {
      listFiles(activeProject.id, activeFolderId)
        .then(setFiles)
        .catch(() => undefined)
    }
  }

  async function onRerunExtraction(file: DmsFile) {
    setRerunningAi(true)
    try {
      const updated = await runFileExtraction(file.id)
      setFiles((prev) => prev.map((f) => (f.id === updated.id ? updated : f)))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to start AI extraction.')
    } finally {
      setRerunningAi(false)
    }
  }

  const refreshProjects = useCallback(async () => {
    setLoadingProjects(true)
    setError('')
    try {
      const items = await listProjects()
      setProjects(items)
      setActiveProject((prev) => (prev ? items.find((p) => p.id === prev.id) || null : null))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load projects.')
    } finally {
      setLoadingProjects(false)
    }
  }, [])

  const refreshWorkspace = useCallback(
    async (projectId: string, folderId: string | null = null) => {
      setLoadingWorkspace(true)
      setError('')
      try {
        const folderItems = await listFolders(projectId)
        setFolders(folderItems)

        // No "All Files" view anymore: default to the project's root folder.
        const root = folderItems.find((f) => f.is_root)
        if (!folderId && root) {
          // Changing activeFolderId re-runs the effect, which loads the root's files.
          setActiveFolderId(root.id)
          return
        }

        const fileItems = await listFiles(projectId, folderId)
        setFiles(fileItems)
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to load project workspace.')
      } finally {
        setLoadingWorkspace(false)
      }
    },
    [],
  )

  useEffect(() => {
    void refreshProjects()
  }, [refreshProjects])

  useEffect(() => {
    if (activeProject) {
      void refreshWorkspace(activeProject.id, activeFolderId)
    }
  }, [activeProject?.id, activeFolderId, refreshWorkspace])

  useEffect(() => {
    if (!projectModalOpen && !folderModalOpen && !uploadModalOpen) return
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setProjectModalOpen(false)
        setFolderModalOpen(false)
        setUploadModalOpen(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [projectModalOpen, folderModalOpen, uploadModalOpen])

  // Load folders for the project selected inside the Global Upload modal
  useEffect(() => {
    if (!uploadModalOpen || !uploadProjectId) {
      setUploadFolders([])
      setUploadFolderId('')
      return
    }
    let cancelled = false
    setLoadingUploadFolders(true)
    listFolders(uploadProjectId)
      .then((items) => {
        if (cancelled) return
        setUploadFolders(items)
        const subfolders = items.filter((f) => !f.is_root)
        setUploadFolderId((prev) => {
          if (prev && subfolders.some((f) => f.id === prev)) return prev
          if (
            activeProject?.id === uploadProjectId &&
            activeFolderId &&
            subfolders.some((f) => f.id === activeFolderId)
          ) {
            return activeFolderId
          }
          return subfolders[0]?.id || ''
        })
      })
      .catch(() => {
        if (!cancelled) {
          setUploadFolders([])
          setUploadFolderId('')
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingUploadFolders(false)
      })
    return () => {
      cancelled = true
    }
  }, [uploadModalOpen, uploadProjectId, activeProject?.id, activeFolderId])

  function openUploadModal() {
    setUploadError('')
    setSelectedFiles([])
    const defaultProjectId = activeProject?.id || writableProjects[0]?.id || ''
    setUploadProjectId(defaultProjectId)
    setUploadFolderId(activeProject?.id === defaultProjectId ? activeFolderId || '' : '')
    setUploadModalOpen(true)
  }

  async function onCreateProject(event: FormEvent) {
    event.preventDefault()
    if (!projectName.trim() || savingProject) return
    setSavingProject(true)
    setProjectFormError('')
    try {
      const created = await createProject({
        name: projectName.trim(),
        description: projectDesc.trim(),
      })
      setProjectName('')
      setProjectDesc('')
      setProjectModalOpen(false)
      await refreshProjects()
      setActiveProject(created)
      setActiveFolderId(null)
    } catch (err) {
      setProjectFormError(err instanceof Error ? err.message : 'Unable to create project.')
    } finally {
      setSavingProject(false)
    }
  }

  async function onDeleteProject(project: DmsProject) {
    if (
      !(await confirm({
        title: 'Delete project?',
        message: (
          <>
            <strong>{project.name}</strong> and all folders and files inside it will be permanently
            deleted.
          </>
        ),
        confirmLabel: 'Delete Project',
      }))
    ) {
      return
    }
    try {
      await deleteProject(project.id)
      if (activeProject?.id === project.id) {
        setActiveProject(null)
        setFolders([])
        setFiles([])
      }
      await refreshProjects()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete project.')
    }
  }

  async function onCreateFolder(event: FormEvent) {
    event.preventDefault()
    if (!activeProject || !folderName.trim() || savingFolder) return
    setSavingFolder(true)
    setFolderFormError('')
    try {
      const created = await createFolder(
        activeProject.id,
        folderName.trim(),
        parentFolder?.id || null,
      )
      setFolderName('')
      setFolderModalOpen(false)
      if (parentFolder) {
        setCollapsedFolders((prev) => ({ ...prev, [parentFolder.id]: false }))
      }
      setParentFolder(null)
      setActiveFolderId(created.id)
      await Promise.all([refreshWorkspace(activeProject.id, created.id), refreshProjects()])
    } catch (err) {
      setFolderFormError(err instanceof Error ? err.message : 'Unable to create folder.')
    } finally {
      setSavingFolder(false)
    }
  }

  async function onDeleteFolder(folder: DmsFolder) {
    if (!activeProject) return
    if (
      !(await confirm({
        title: 'Delete folder?',
        message: (
          <>
            <strong>{folder.name}</strong> and all files inside it will be permanently deleted.
          </>
        ),
        confirmLabel: 'Delete Folder',
      }))
    ) {
      return
    }
    try {
      await deleteFolder(activeProject.id, folder.id)
      const nextFolderId = activeFolderId === folder.id ? null : activeFolderId
      setActiveFolderId(nextFolderId)
      await Promise.all([refreshWorkspace(activeProject.id, nextFolderId), refreshProjects()])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete folder.')
    }
  }

  function addPickedFiles(list: FileList | null) {
    if (!list || !list.length) return
    const next = Array.from(list)
    setSelectedFiles((prev) => [...prev, ...next])
  }

  function onFileInputChange(event: ChangeEvent<HTMLInputElement>) {
    addPickedFiles(event.target.files)
    event.target.value = ''
  }

  function onDropFiles(event: DragEvent<HTMLDivElement>) {
    event.preventDefault()
    setDragging(false)
    addPickedFiles(event.dataTransfer.files)
  }

  async function onUploadSubmit(event: FormEvent) {
    event.preventDefault()
    if (!uploadProjectId || !uploadFolderId || !selectedFiles.length || uploading) return
    setUploading(true)
    setUploadError('')
    try {
      await uploadFiles(uploadProjectId, uploadFolderId, selectedFiles)
      setUploadModalOpen(false)
      setSelectedFiles([])
      await refreshProjects()
      if (activeProject?.id === uploadProjectId) {
        await refreshWorkspace(uploadProjectId, activeFolderId)
      }
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Unable to upload files.')
    } finally {
      setUploading(false)
    }
  }

  async function onDeleteFile(file: DmsFile) {
    const ok = await confirm({
      title: 'Delete file?',
      message: (
        <>
          <strong>{file.name}</strong> and all its versions will be permanently deleted.
        </>
      ),
      confirmLabel: 'Delete File',
    })
    if (!ok) return
    try {
      await deleteFile(file.id)
      if (activeProject) {
        await Promise.all([refreshWorkspace(activeProject.id, activeFolderId), refreshProjects()])
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete file.')
    }
  }

  useEffect(() => {
    if (!viewFile || !viewVersion) {
      setViewUrl(null)
      setViewContentType('')
      setViewError('')
      return
    }
    let cancelled = false
    let objectUrl: string | null = null
    setLoadingView(true)
    setViewError('')
    setViewUrl(null)
    void (async () => {
      try {
        const { blob, contentType } = await fetchFilePreviewBlob(viewFile.id, viewVersion)
        if (cancelled) return
        objectUrl = URL.createObjectURL(blob)
        setViewUrl(objectUrl)
        setViewContentType(contentType)
      } catch (err) {
        if (!cancelled) {
          setViewError(err instanceof Error ? err.message : 'Unable to preview file.')
        }
      } finally {
        if (!cancelled) setLoadingView(false)
      }
    })()
    return () => {
      cancelled = true
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [viewFile, viewVersion])

  function openViewModal(file: DmsFile) {
    const activeVer = selectedVersions[file.id] || file.version || '1.0'
    setViewFile(file)
    setViewVersion(activeVer)
  }

  function closeViewModal() {
    setViewFile(null)
    setViewVersion('')
  }

  function openUpdateModal(file: DmsFile) {
    setUpdateTargetFile(file)
    setUpdatePickedFile(null)
    setUpdateError('')
  }

  async function onUpdateVersionSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!updateTargetFile || !updatePickedFile) {
      setUpdateError('Please select a file to upload as the new version.')
      return
    }
    setUpdatingVersion(true)
    setUpdateError('')
    try {
      const updated = await uploadFileVersion(updateTargetFile.id, updatePickedFile)
      setFiles((prev) => prev.map((f) => (f.id === updated.id ? updated : f)))
      setSelectedVersions((prev) => ({ ...prev, [updated.id]: updated.version }))
      setUpdateTargetFile(null)
      setUpdatePickedFile(null)
    } catch (err) {
      setUpdateError(err instanceof Error ? err.message : 'Unable to update file version.')
    } finally {
      setUpdatingVersion(false)
    }
  }

  const filteredProjects = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return projects
    return projects.filter(
      (p) => p.name.toLowerCase().includes(q) || p.description.toLowerCase().includes(q),
    )
  }, [projects, query])

  const filteredFiles = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return files
    return files.filter(
      (f) => f.name.toLowerCase().includes(q) || f.folder_name.toLowerCase().includes(q),
    )
  }, [files, query])

  const folderChildrenMap = useMemo(() => {
    const map: Record<string, DmsFolder[]> = {}
    for (const f of folders) {
      const key = f.parent_id || '__root__'
      if (!map[key]) map[key] = []
      map[key].push(f)
    }
    return map
  }, [folders])

  const uploadFolderOptions = useMemo(() => {
    const byParent: Record<string, DmsFolder[]> = {}
    let rootId: string | null = null
    for (const f of uploadFolders) {
      if (f.is_root) {
        rootId = f.id
        continue
      }
      const key = f.parent_id || '__root__'
      if (!byParent[key]) byParent[key] = []
      byParent[key].push(f)
    }
    const result: Array<{ id: string; label: string }> = []
    function walk(parentKey: string, prefix: string) {
      for (const node of byParent[parentKey] || []) {
        const label = prefix ? `${prefix} / ${node.name}` : node.name
        result.push({ id: node.id, label })
        walk(node.id, label)
      }
    }
    if (rootId) {
      walk(rootId, '')
    } else {
      walk('__root__', '')
    }
    return result
  }, [uploadFolders])

  function openAddSubfolder(folder: DmsFolder) {
    setParentFolder(folder)
    setFolderName('')
    setFolderFormError('')
    setFolderModalOpen(true)
  }

  function renderFolderNodes(parentKey: string): ReactNode {
    const nodes = folderChildrenMap[parentKey] || []
    if (!nodes.length) return null
    return nodes.map((folder) => {
      const children = folderChildrenMap[folder.id] || []
      const hasChildren = children.length > 0
      const isCollapsed = Boolean(collapsedFolders[folder.id])
      return (
        <li key={folder.id} className="dms-tree-item">
          <div className="dms-folder-row">
            {hasChildren ? (
              <button
                type="button"
                className="dms-tree-chevron"
                aria-label={isCollapsed ? `Expand ${folder.name}` : `Collapse ${folder.name}`}
                onClick={() =>
                  setCollapsedFolders((prev) => ({ ...prev, [folder.id]: !prev[folder.id] }))
                }
              >
                <svg
                  className={isCollapsed ? undefined : 'open'}
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  aria-hidden
                >
                  <path d="m9 6 6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
            ) : (
              <span className="dms-tree-spacer" aria-hidden />
            )}

            <button
              type="button"
              className={`dms-folder-btn${activeFolderId === folder.id ? ' active' : ''}`}
              onClick={() => setActiveFolderId(folder.id)}
            >
              <span className="dms-folder-name" title={folder.name}>
                {folder.name}
              </span>
            </button>

            {canWrite ? (
              <button
                type="button"
                className="cmp-icon-btn dms-folder-add"
                title={`Add subfolder in ${folder.name}`}
                aria-label={`Add subfolder in ${folder.name}`}
                onClick={() => openAddSubfolder(folder)}
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden>
                  <path d="M12 5v14M5 12h14" strokeLinecap="round" />
                </svg>
              </button>
            ) : null}

            {canWrite && !folder.is_root ? (
              <button
                type="button"
                className="cmp-icon-btn dms-folder-del"
                title={`Delete ${folder.name}`}
                aria-label={`Delete ${folder.name}`}
                onClick={() => void onDeleteFolder(folder)}
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden>
                  <path d="M4.5 6.5h15M9.5 6.5V4.8a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1v1.7" strokeLinecap="round" />
                  <path d="M6.5 6.5 7.4 19a1.5 1.5 0 0 0 1.5 1.4h6.2a1.5 1.5 0 0 0 1.5-1.4l.9-12.5" strokeLinejoin="round" />
                </svg>
              </button>
            ) : null}
          </div>

          {hasChildren && !isCollapsed ? (
            <ul className="dms-tree-children">{renderFolderNodes(folder.id)}</ul>
          ) : null}
        </li>
      )
    })
  }

  return (
    <div className="members-page">
      {activeProject ? (
        <div className="cmp-company-banner">
          <div className="cmp-company-banner-left">
            <span className="cmp-banner-logo" aria-hidden>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                <path
                  d="M3.5 7.5a2 2 0 0 1 2-2h4.2l2 2h6.8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2v-10Z"
                  strokeLinejoin="round"
                />
              </svg>
            </span>
            <div className="cmp-banner-meta">
              <h1>{activeProject.name}</h1>
              <p>
                {activeProject.description ||
                  `${activeProject.folder_count} folders · ${activeProject.file_count} files`}
              </p>
            </div>
          </div>
          <button
            type="button"
            className="udi-btn udi-btn-ghost cmp-back-btn"
            onClick={() => {
              setActiveProject(null)
              setActiveFolderId(null)
              setQuery('')
            }}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
              <path d="M15 6 9 12l6 6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            All Projects
          </button>
        </div>
      ) : null}

      <div className="company-toolbar">
        <div className="cmp-search">
          <label htmlFor={searchId} className="cmp-visually-hidden">
            {activeProject ? 'Search files' : 'Search projects'}
          </label>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
            <circle cx="11" cy="11" r="6.5" />
            <path d="m16 16 4 4" strokeLinecap="round" />
          </svg>
          <input
            id={searchId}
            type="search"
            className="cmp-input"
            placeholder={activeProject ? 'Search files' : 'Search projects'}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </div>

        <div className="cmp-list-actions">
          <button
            type="button"
            className="cmp-refresh-btn"
            onClick={() => {
              void refreshProjects()
              if (activeProject) void refreshWorkspace(activeProject.id, activeFolderId)
            }}
            disabled={loadingProjects || loadingWorkspace}
            aria-label="Refresh"
            title="Refresh"
          >
            <svg
              className={loadingProjects || loadingWorkspace ? 'cmp-spin-icon' : undefined}
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              aria-hidden
            >
              <path
                d="M20 12a8 8 0 1 1-2.34-5.66L20 8.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path d="M20 4v4.5h-4.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>

          {(activeProject ? canWrite : writableProjects.length > 0) ? (
            <button
              type="button"
              className="udi-btn udi-btn-secondary cmp-add-btn"
              onClick={openUploadModal}
              title="Upload files to a folder"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
                <path d="M12 15.5V4.5M7.5 9 12 4.5 16.5 9" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M4.5 15v3a1.5 1.5 0 0 0 1.5 1.5h12a1.5 1.5 0 0 0 1.5-1.5v-3" strokeLinecap="round" />
              </svg>
              Upload Files
            </button>
          ) : null}

          {activeProject && !canWrite ? (
            <span className="cmp-role-badge" title="You can view and download files only">
              Read only
            </span>
          ) : null}

          {!activeProject && canManageProjects ? (
            <button
              type="button"
              className="udi-btn udi-btn-primary cmp-add-btn"
              onClick={() => {
                setProjectName('')
                setProjectDesc('')
                setProjectFormError('')
                setProjectModalOpen(true)
              }}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden>
                <path d="M12 5v14M5 12h14" strokeLinecap="round" />
              </svg>
              New Project
            </button>
          ) : null}
        </div>
      </div>

      {aiNotice ? (
        <div className="cmp-alert success" role="status">
          <div className="cmp-alert-body">
            <span>{aiNotice}</span>
          </div>
        </div>
      ) : null}

      {error ? (
        <div className="cmp-alert error" role="alert">
          <div className="cmp-alert-body">
            <span>{error}</span>
          </div>
        </div>
      ) : null}

      {!activeProject ? (
        <section className="members-card cmp-card">
          <div className="cmp-list-head">
            <div className="cmp-list-title">
              <h2>Projects</h2>
              {!loadingProjects ? (
                <span className="cmp-count">
                  {projects.length} {projects.length === 1 ? 'project' : 'projects'}
                </span>
              ) : null}
            </div>
          </div>

          {loadingProjects ? (
            <div className="cmp-skeleton" aria-busy="true">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="cmp-skeleton-row">
                  <span className="cmp-skeleton-block cmp-skeleton-avatar" />
                  <span className="cmp-skeleton-block cmp-skeleton-line" />
                </div>
              ))}
            </div>
          ) : filteredProjects.length === 0 ? (
            <div className="cmp-state">
              <p className="cmp-state-title">
                {projects.length === 0 ? 'No projects yet' : 'No matching projects'}
              </p>
              <p className="cmp-state-text">
                {projects.length === 0
                  ? 'Create a project to start organizing folders and documents.'
                  : `No project matches “${query.trim()}”.`}
              </p>
            </div>
          ) : (
            <div className="cmp-table-wrap">
              <table className="cmp-table">
                <thead>
                  <tr>
                    <th scope="col">Project Name</th>
                    <th scope="col">Folders</th>
                    <th scope="col">Files</th>
                    <th scope="col">Created</th>
                    <th scope="col" className="cmp-action-col">
                      Action
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {filteredProjects.map((project) => (
                    <tr key={project.id}>
                      <td>
                        <div className="cmp-user-cell">
                          <span className="cmp-user-primary">{project.name}</span>
                          {project.description ? (
                            <span className="cmp-user-sub">{project.description}</span>
                          ) : null}
                        </div>
                      </td>
                      <td>{project.folder_count}</td>
                      <td>{project.file_count}</td>
                      <td>{formatDate(project.created_at)}</td>
                      <td className="cmp-action-cell">
                        <div className="cmp-row-actions">
                          <button
                            type="button"
                            className="cmp-row-icon-btn users"
                            title={`Open ${project.name}`}
                            aria-label={`Open ${project.name}`}
                            onClick={() => {
                              setActiveProject(project)
                              setActiveFolderId(null)
                              setQuery('')
                            }}
                          >
                            <svg
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="1.9"
                              aria-hidden
                            >
                              <path
                                d="M3.5 7.5a2 2 0 0 1 2-2h4.2l2 2h6.8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2v-10Z"
                                strokeLinejoin="round"
                              />
                            </svg>
                          </button>
                          {canManageProjects ? (
                          <button
                            type="button"
                            className="cmp-row-icon-btn delete"
                            title={`Delete ${project.name}`}
                            aria-label={`Delete ${project.name}`}
                            onClick={() => void onDeleteProject(project)}
                          >
                            <svg
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="1.9"
                              aria-hidden
                            >
                              <path
                                d="M4.5 6.5h15M9.5 6.5V4.8a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1v1.7"
                                strokeLinecap="round"
                              />
                              <path
                                d="M6.5 6.5 7.4 19a1.5 1.5 0 0 0 1.5 1.4h6.2a1.5 1.5 0 0 0 1.5-1.4l.9-12.5"
                                strokeLinejoin="round"
                              />
                              <path d="M10 11v5.5M14 11v5.5" strokeLinecap="round" />
                            </svg>
                          </button>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      ) : (
        <div
          className={`dms-workspace-grid${foldersPanelCollapsed ? ' folders-collapsed' : ''}`}
        >
          <aside
            className={`members-card cmp-card dms-folders-panel${
              foldersPanelCollapsed ? ' collapsed' : ''
            }`}
          >
            <div className="cmp-list-head">
              {!foldersPanelCollapsed ? <h2>Folders</h2> : null}
              <button
                type="button"
                className="cmp-icon-btn"
                onClick={() => setFoldersPanelCollapsed((prev) => !prev)}
                aria-label={foldersPanelCollapsed ? 'Expand folders panel' : 'Collapse folders panel'}
                title={foldersPanelCollapsed ? 'Expand folders' : 'Collapse folders'}
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
                  {foldersPanelCollapsed ? (
                    <path d="m9 6 6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
                  ) : (
                    <path d="m15 6-6 6 6 6" strokeLinecap="round" strokeLinejoin="round" />
                  )}
                </svg>
              </button>
            </div>

            {!foldersPanelCollapsed ? (
              <ul className="dms-folder-list">
                {renderFolderNodes('__root__')}
              </ul>
            ) : null}
          </aside>

          <section className="members-card cmp-card">
            <div className="cmp-list-head">
              <div className="cmp-list-title">
                <h2>
                  {activeFolderId
                    ? folders.find((f) => f.id === activeFolderId)?.name || 'Files'
                    : 'Files'}
                </h2>
                <span className="cmp-count">
                  {filteredFiles.length} {filteredFiles.length === 1 ? 'file' : 'files'}
                </span>
              </div>
              {activeFolder ? (
                <FolderAiButton
                  folder={activeFolder}
                  canConfigure={canConfigureAi && canWrite}
                  onClick={() => setAiConfigFolder(activeFolder)}
                />
              ) : null}
            </div>

            {loadingWorkspace ? (
              <div className="cmp-skeleton" aria-busy="true">
                {Array.from({ length: 3 }).map((_, i) => (
                  <div key={i} className="cmp-skeleton-row">
                    <span className="cmp-skeleton-block cmp-skeleton-line" />
                    <span className="cmp-skeleton-block cmp-skeleton-pill" />
                  </div>
                ))}
              </div>
            ) : filteredFiles.length === 0 ? (
              <div className="cmp-state">
                <p className="cmp-state-title">No files uploaded yet</p>
                <p className="cmp-state-text">
                  Use the <strong>Upload Files</strong> button above to upload documents into a
                  folder.
                </p>
              </div>
            ) : (
              <div className="cmp-table-wrap">
                <table className="cmp-table">
                  <thead>
                    <tr>
                      <th scope="col">File Name</th>
                      <th scope="col">Version</th>
                      <th scope="col">Size</th>
                      <th scope="col">Uploaded By</th>
                      {showUploadStatusColumn ? <th scope="col">Status</th> : null}
                      {showAiColumn ? <th scope="col">AI Data</th> : null}
                      <th scope="col">Date</th>
                      <th scope="col" className="cmp-action-col">
                        Action
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredFiles.map((file) => {
                      const versions = file.versions?.length
                        ? file.versions
                        : [
                            {
                              version: file.version || '1.0',
                              name: file.name,
                              content_type: file.content_type,
                              size_bytes: file.size_bytes,
                              uploaded_by_name: file.uploaded_by_name,
                              created_at: file.created_at,
                            },
                          ]
                      const activeVer = selectedVersions[file.id] || file.version || versions[0].version
                      const verEntry =
                        versions.find((v) => v.version === activeVer) || versions[0]

                      return (
                        <tr key={file.id}>
                          <td className="cmp-name-cell" title={file.name}>
                            {file.name}
                          </td>
                          <td>
                            <select
                              className="dms-version-select"
                              aria-label={`Version for ${file.name}`}
                              value={activeVer}
                              onChange={(event) =>
                                setSelectedVersions((prev) => ({
                                  ...prev,
                                  [file.id]: event.target.value,
                                }))
                              }
                            >
                              {versions.map((v) => (
                                <option key={v.version} value={v.version}>
                                  v{v.version}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td>{formatSize(verEntry.size_bytes)}</td>
                          <td>{verEntry.uploaded_by_name || '—'}</td>
                          {showUploadStatusColumn ? (
                            <td>
                              {file.upload_status === 'pending_approval' ? (
                                <span className="dms-ai-pill pending">Pending</span>
                              ) : file.upload_status === 'approved' ? (
                                <span className="dms-ai-pill completed">Approved</span>
                              ) : file.upload_status === 'rejected' ? (
                                <span className="dms-ai-pill failed">Rejected</span>
                              ) : (
                                '—'
                              )}
                            </td>
                          ) : null}
                          {showAiColumn ? (
                            <td>
                              <AiStatusPill
                                extraction={file.ai_extraction}
                                onClick={() => {
                                  if (!activeProject) return
                                  navigate(`/workspace/projects/${activeProject.id}/files/${file.id}/ai`, {
                                    state: {
                                      file,
                                      projectName: activeProject.name,
                                      folderName: activeFolder?.name || file.folder_name,
                                      canWrite,
                                    },
                                  })
                                }}
                              />
                            </td>
                          ) : null}
                          <td>{formatDate(verEntry.created_at)}</td>
                          <td className="cmp-action-cell">
                            <div className="cmp-row-actions">
                              <button
                                type="button"
                                className="cmp-row-icon-btn users"
                                title="View"
                                aria-label={`View ${file.name}`}
                                onClick={() => openViewModal(file)}
                              >
                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden>
                                  <path d="M2.5 12s3.5-6.5 9.5-6.5 9.5 6.5 9.5 6.5-3.5 6.5-9.5 6.5S2.5 12 2.5 12Z" strokeLinejoin="round" />
                                  <circle cx="12" cy="12" r="2.75" />
                                </svg>
                              </button>
                              {canWrite ? (
                                <button
                                  type="button"
                                  className="cmp-row-icon-btn edit"
                                  title="Update version"
                                  aria-label={`Update version for ${file.name}`}
                                  onClick={() => openUpdateModal(file)}
                                >
                                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden>
                                    <path d="M12 15.5V4.5M7.5 9 12 4.5 16.5 9" strokeLinecap="round" strokeLinejoin="round" />
                                    <path d="M4.5 15v3a1.5 1.5 0 0 0 1.5 1.5h12a1.5 1.5 0 0 0 1.5-1.5v-3" strokeLinecap="round" />
                                  </svg>
                                </button>
                              ) : null}
                              <button
                                type="button"
                                className="cmp-row-icon-btn users"
                                title="Download"
                                aria-label={`Download ${file.name}`}
                                onClick={() => void downloadFile(file.id, verEntry.name || file.name, activeVer)}
                              >
                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden>
                                  <path d="M12 4.5v11M7.5 11.5 12 16l4.5-4.5" strokeLinecap="round" strokeLinejoin="round" />
                                  <path d="M4.5 19.5h15" strokeLinecap="round" />
                                </svg>
                              </button>
                              {canWrite ? (
                                <button
                                  type="button"
                                  className="cmp-row-icon-btn delete"
                                  title="Delete"
                                  aria-label={`Delete ${file.name}`}
                                  onClick={() => void onDeleteFile(file)}
                                >
                                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden>
                                    <path d="M4.5 6.5h15M9.5 6.5V4.8a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1v1.7" strokeLinecap="round" />
                                    <path d="M6.5 6.5 7.4 19a1.5 1.5 0 0 0 1.5 1.4h6.2a1.5 1.5 0 0 0 1.5-1.4l.9-12.5" strokeLinejoin="round" />
                                    <path d="M10 11v5.5M14 11v5.5" strokeLinecap="round" />
                                  </svg>
                                </button>
                              ) : null}
                            </div>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}

      {/* New Project Modal */}
      {projectModalOpen ? (
        <div
          className="cmp-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="New Project"
          onClick={(event) => {
            if (event.target === event.currentTarget) setProjectModalOpen(false)
          }}
        >
          <div className="cmp-modal">
            <section className="members-card cmp-card">
              <div className="cmp-card-head cmp-card-head-row">
                <h2>New Project</h2>
                <button
                  type="button"
                  className="cmp-icon-btn"
                  onClick={() => setProjectModalOpen(false)}
                  aria-label="Close modal"
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
                    <path d="M6 6l12 12M18 6 6 18" strokeLinecap="round" />
                  </svg>
                </button>
              </div>
              {projectFormError ? (
                <div className="cmp-alert error" role="alert">
                  <div className="cmp-alert-body">
                    <span>{projectFormError}</span>
                  </div>
                </div>
              ) : null}
              <form className="cmp-form" onSubmit={(event) => void onCreateProject(event)}>
                <div className="cmp-field">
                  <label className="cmp-label">Project Name *</label>
                  <input
                    className="cmp-input"
                    required
                    value={projectName}
                    onChange={(event) => setProjectName(event.target.value)}
                    placeholder="e.g. Q4 Audit 2026"
                  />
                </div>
                <div className="cmp-field">
                  <label className="cmp-label">Description (optional)</label>
                  <input
                    className="cmp-input"
                    value={projectDesc}
                    onChange={(event) => setProjectDesc(event.target.value)}
                    placeholder="Short description of this project"
                  />
                </div>
                <button
                  type="submit"
                  className="udi-btn udi-btn-primary cmp-submit"
                  disabled={!projectName.trim() || savingProject}
                >
                  {savingProject ? 'Creating…' : 'Create Project'}
                </button>
              </form>
            </section>
          </div>
        </div>
      ) : null}

      {/* New Folder Modal */}
      {folderModalOpen ? (
        <div
          className="cmp-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="New Folder"
          onClick={(event) => {
            if (event.target === event.currentTarget) setFolderModalOpen(false)
          }}
        >
          <div className="cmp-modal">
            <section className="members-card cmp-card">
              <div className="cmp-card-head cmp-card-head-row">
                <h2>
                  {parentFolder ? `New Subfolder in ${parentFolder.name}` : 'New Subfolder'}
                </h2>
                <button
                  type="button"
                  className="cmp-icon-btn"
                  onClick={() => setFolderModalOpen(false)}
                  aria-label="Close modal"
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
                    <path d="M6 6l12 12M18 6 6 18" strokeLinecap="round" />
                  </svg>
                </button>
              </div>
              {folderFormError ? (
                <div className="cmp-alert error" role="alert">
                  <div className="cmp-alert-body">
                    <span>{folderFormError}</span>
                  </div>
                </div>
              ) : null}
              <form className="cmp-form" onSubmit={(event) => void onCreateFolder(event)}>
                <div className="cmp-field">
                  <label className="cmp-label">Folder Name *</label>
                  <input
                    className="cmp-input"
                    required
                    value={folderName}
                    onChange={(event) => setFolderName(event.target.value)}
                    placeholder="e.g. Invoices, Contracts, Tax Returns"
                  />
                </div>
                <button
                  type="submit"
                  className="udi-btn udi-btn-primary cmp-submit"
                  disabled={!folderName.trim() || savingFolder}
                >
                  {savingFolder ? 'Creating…' : 'Create Folder'}
                </button>
              </form>
            </section>
          </div>
        </div>
      ) : null}

      {/* Global Multi-File Upload Modal */}
      {uploadModalOpen ? (
        <div
          className="cmp-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Upload Files"
          onClick={(event) => {
            if (event.target === event.currentTarget) setUploadModalOpen(false)
          }}
        >
          <div className="cmp-modal cmp-modal-wide">
            <section className="members-card cmp-card">
              <div className="cmp-card-head cmp-card-head-row">
                <h2>Upload Files</h2>
                <button
                  type="button"
                  className="cmp-icon-btn"
                  onClick={() => setUploadModalOpen(false)}
                  disabled={uploading}
                  aria-label="Close modal"
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
                    <path d="M6 6l12 12M18 6 6 18" strokeLinecap="round" />
                  </svg>
                </button>
              </div>

              {uploadError ? (
                <div className="cmp-alert error" role="alert">
                  <div className="cmp-alert-body">
                    <span>{uploadError}</span>
                  </div>
                </div>
              ) : null}

              <form className="cmp-form" onSubmit={(event) => void onUploadSubmit(event)}>
                {activeProject ? (
                  <div className="dms-upload-project-pill">
                    <span className="dms-upload-project-label">Project</span>
                    <strong>{activeProject.name}</strong>
                  </div>
                ) : (
                  <div className="cmp-field">
                    <label className="cmp-label">Project *</label>
                    <select
                      className="cmp-input"
                      required
                      value={uploadProjectId}
                      onChange={(event) => setUploadProjectId(event.target.value)}
                      disabled={uploading}
                    >
                      {writableProjects.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="cmp-field">
                  <label className="cmp-label">Folder *</label>
                  <select
                    className="cmp-input"
                    required
                    value={uploadFolderId}
                    onChange={(event) => setUploadFolderId(event.target.value)}
                    disabled={uploading || loadingUploadFolders || !uploadFolderOptions.length}
                  >
                    {loadingUploadFolders ? (
                      <option value="">Loading folders…</option>
                    ) : !uploadFolderOptions.length ? (
                      <option value="">Create a subfolder first</option>
                    ) : (
                      uploadFolderOptions.map((opt) => (
                        <option key={opt.id} value={opt.id}>
                          {opt.label}
                        </option>
                      ))
                    )}
                  </select>
                </div>

                <div className="cmp-field">
                  <label className="cmp-label">Files *</label>
                  <input
                    ref={fileInputRef}
                    type="file"
                    multiple
                    className="cmp-visually-hidden"
                    onChange={onFileInputChange}
                    disabled={uploading}
                  />
                  <div
                    role="button"
                    tabIndex={0}
                    className={`cmp-dropzone${dragging ? ' dragging' : ''}`}
                    onClick={() => fileInputRef.current?.click()}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault()
                        fileInputRef.current?.click()
                      }
                    }}
                    onDragOver={(event) => {
                      event.preventDefault()
                      setDragging(true)
                    }}
                    onDragLeave={() => setDragging(false)}
                    onDrop={onDropFiles}
                  >
                    <span className="cmp-dropzone-icon" aria-hidden>
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                        <path d="M12 15.5V4.5M7.5 9 12 4.5 16.5 9" strokeLinecap="round" strokeLinejoin="round" />
                        <path d="M4.5 15v3a1.5 1.5 0 0 0 1.5 1.5h12a1.5 1.5 0 0 0 1.5-1.5v-3" strokeLinecap="round" />
                      </svg>
                    </span>
                    <span className="cmp-dropzone-title">
                      <strong>Click to upload</strong> or drag and drop multiple files
                    </span>
                    <span className="cmp-dropzone-hint">Up to 50MB per file</span>
                  </div>
                </div>

                {selectedFiles.length > 0 ? (
                  <ul className="dms-selected-files">
                    {selectedFiles.map((file, idx) => (
                      <li key={`${file.name}-${idx}`}>
                        <div className="cmp-logo-file-meta">
                          <span className="cmp-logo-file-name" title={file.name}>
                            {file.name}
                          </span>
                          <span className="cmp-logo-file-size">{formatSize(file.size)}</span>
                        </div>
                        <button
                          type="button"
                          className="cmp-icon-btn"
                          aria-label={`Remove ${file.name}`}
                          onClick={() =>
                            setSelectedFiles((prev) => prev.filter((_, i) => i !== idx))
                          }
                        >
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
                            <path d="M6 6l12 12M18 6 6 18" strokeLinecap="round" />
                          </svg>
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : null}

                <button
                  type="submit"
                  className="udi-btn udi-btn-primary cmp-submit"
                  disabled={!uploadProjectId || !uploadFolderId || !selectedFiles.length || uploading}
                >
                  {uploading ? (
                    <>
                      <span className="cmp-spinner" aria-hidden />
                      Uploading…
                    </>
                  ) : (
                    `Upload ${selectedFiles.length || ''} ${selectedFiles.length === 1 ? 'File' : 'Files'}`
                  )}
                </button>
              </form>
            </section>
          </div>
        </div>
      ) : null}

      {activeProject && activeFolder?.ai_config ? (
        <FolderChatbot
          projectId={activeProject.id}
          folderId={activeFolder.id}
          folderName={activeFolder.name}
        />
      ) : null}

      {aiConfigFolder && activeProject
        ? createPortal(
            <FolderAiConfigModal
              projectId={activeProject.id}
              folder={aiConfigFolder}
              onClose={() => setAiConfigFolder(null)}
              onSaved={onAiConfigSaved}
            />,
            document.body,
          )
        : null}

      {aiDataFile
        ? createPortal(
            <AiDataModal
              file={aiDataFile}
              canRerun={canWrite && Boolean(activeFolder?.ai_config)}
              rerunning={rerunningAi}
              onRerun={() => void onRerunExtraction(aiDataFile)}
              onClose={() => setAiDataFileId(null)}
            />,
            document.body,
          )
        : null}

      {/* View File Modal */}
      {viewFile
        ? createPortal(
            <div
              className="cmp-modal-backdrop"
              role="dialog"
              aria-modal="true"
              aria-label={`View ${viewFile.name}`}
              onClick={(event) => {
                if (event.target === event.currentTarget) closeViewModal()
              }}
            >
              <div className="cmp-modal dms-view-modal">
                <section className="members-card cmp-card dms-view-card">
                  <div className="cmp-card-head cmp-card-head-row dms-view-head">
                    <h2 className="dms-view-title" title={viewFile.name}>
                      {viewFile.name}
                    </h2>
                    <div className="dms-view-head-actions">
                      <select
                        className="dms-version-select dms-version-select-lg"
                        aria-label="Select document version"
                        value={viewVersion}
                        onChange={(event) => {
                          const nextVer = event.target.value
                          setViewVersion(nextVer)
                          setSelectedVersions((prev) => ({ ...prev, [viewFile.id]: nextVer }))
                        }}
                      >
                        {(viewFile.versions?.length
                          ? viewFile.versions
                          : [{ version: viewFile.version || '1.0' }]
                        ).map((v) => (
                          <option key={v.version} value={v.version}>
                            v{v.version}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        className="cmp-icon-btn"
                        onClick={closeViewModal}
                        aria-label="Close preview"
                      >
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
                          <path d="M6 6l12 12M18 6 6 18" strokeLinecap="round" />
                        </svg>
                      </button>
                    </div>
                  </div>

                  <div className="dms-view-body">
                    {loadingView ? (
                      <div className="dms-view-status">
                        <span className="cmp-spinner" aria-hidden />
                        <span>Loading preview…</span>
                      </div>
                    ) : viewError ? (
                      <div className="cmp-alert error" role="alert">
                        <div className="cmp-alert-body">
                          <span>{viewError}</span>
                        </div>
                      </div>
                    ) : viewUrl ? (
                      viewContentType.startsWith('image/') ? (
                        <img src={viewUrl} alt={viewFile.name} className="dms-view-image" />
                      ) : viewContentType.includes('pdf') || viewContentType.startsWith('text/') ? (
                        <iframe
                          src={viewUrl}
                          title={`${viewFile.name} v${viewVersion}`}
                          className="dms-view-frame"
                        />
                      ) : (
                        <div className="dms-view-fallback">
                          <p>Preview is not supported for this file type ({viewContentType || 'binary'}).</p>
                          <button
                            type="button"
                            className="udi-btn udi-btn-primary"
                            onClick={() => void downloadFile(viewFile.id, viewFile.name, viewVersion)}
                          >
                            Download v{viewVersion}
                          </button>
                        </div>
                      )
                    ) : null}
                  </div>
                </section>
              </div>
            </div>,
            document.body,
          )
        : null}

      {/* Update Version Modal */}
      {updateTargetFile ? (
        <div
          className="cmp-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Update File Version"
          onClick={(event) => {
            if (event.target === event.currentTarget && !updatingVersion) {
              setUpdateTargetFile(null)
            }
          }}
        >
          <div className="cmp-modal">
            <section className="members-card cmp-card">
              <div className="cmp-card-head cmp-card-head-row">
                <h2>Update Version</h2>
                <button
                  type="button"
                  className="cmp-icon-btn"
                  onClick={() => !updatingVersion && setUpdateTargetFile(null)}
                  aria-label="Close modal"
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
                    <path d="M6 6l12 12M18 6 6 18" strokeLinecap="round" />
                  </svg>
                </button>
              </div>

              {updateError ? (
                <div className="cmp-alert error" role="alert">
                  <div className="cmp-alert-body">
                    <span>{updateError}</span>
                  </div>
                </div>
              ) : null}

              <form className="cmp-form" onSubmit={(event) => void onUpdateVersionSubmit(event)}>
                <div className="dms-upload-project-pill">
                  <span className="dms-upload-project-label">Current</span>
                  <strong className="dms-view-title">{updateTargetFile.name}</strong>
                  <span className="cmp-count">v{updateTargetFile.version || '1.0'}</span>
                </div>

                <div className="cmp-field">
                  <label className="cmp-label">New Version File *</label>
                  <input
                    ref={updateInputRef}
                    type="file"
                    className="cmp-visually-hidden"
                    onChange={(event) => {
                      const picked = event.target.files?.[0] || null
                      setUpdatePickedFile(picked)
                      setUpdateError('')
                      event.target.value = ''
                    }}
                    disabled={updatingVersion}
                  />
                  <div
                    role="button"
                    tabIndex={0}
                    className="cmp-dropzone"
                    onClick={() => updateInputRef.current?.click()}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault()
                        updateInputRef.current?.click()
                      }
                    }}
                  >
                    <span className="cmp-dropzone-icon" aria-hidden>
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                        <path d="M12 15.5V4.5M7.5 9 12 4.5 16.5 9" strokeLinecap="round" strokeLinejoin="round" />
                        <path d="M4.5 15v3a1.5 1.5 0 0 0 1.5 1.5h12a1.5 1.5 0 0 0 1.5-1.5v-3" strokeLinecap="round" />
                      </svg>
                    </span>
                    <p className="cmp-dropzone-text">
                      {updatePickedFile ? (
                        <strong>{updatePickedFile.name}</strong>
                      ) : (
                        <>
                          <strong>Click to choose</strong> the updated file
                        </>
                      )}
                    </p>
                    <span className="cmp-dropzone-hint">
                      {updatePickedFile
                        ? formatSize(updatePickedFile.size)
                        : 'Up to 50MB'}
                    </span>
                  </div>
                </div>

                <button
                  type="submit"
                  className="udi-btn udi-btn-primary cmp-submit"
                  disabled={!updatePickedFile || updatingVersion}
                >
                  {updatingVersion ? (
                    <>
                      <span className="cmp-spinner" aria-hidden />
                      Uploading New Version…
                    </>
                  ) : (
                    'Upload New Version'
                  )}
                </button>
              </form>
            </section>
          </div>
        </div>
      ) : null}
    </div>
  )
}
