/** Client-side batch dashboard analytics derived from jobs + uploads + runs. */

import type { BatchJob, BatchRun, BatchUploadItem } from '../../api/batch'

export type BatchJobPipelineStatus =
  | 'Empty'
  | 'Queued'
  | 'Processing'
  | 'Completed'
  | 'Partially Failed'
  | 'Failed'

export type BatchJobStats = {
  jobId: string
  total: number
  processed: number
  failed: number
  queued: number
  processing: number
  progressPercent: number
  averageConfidence: number | null
  averageProcessingSeconds: number | null
  lastUploadTime: string | null
  lastProcessedTime: string | null
  latestUploadedFile: string | null
  pipelineStatus: BatchJobPipelineStatus
}

export type BatchDashboardStats = {
  totalJobs: number
  activeJobs: number
  disabledJobs: number
  totalUploaded: number
  documentsProcessed: number
  documentsFailed: number
  averageConfidence: number | null
  lastProcessingTime: string | null
}

export type BatchActivityEvent = {
  id: string
  jobId: string
  jobName: string
  message: string
  timestamp: string
}

function toNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null
  const n = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(n) ? n : null
}

function parseTime(value: string | null | undefined): number {
  if (!value) return 0
  const ms = Date.parse(value)
  return Number.isFinite(ms) ? ms : 0
}

function durationSeconds(createdAt: string, updatedAt: string): number | null {
  const start = parseTime(createdAt)
  const end = parseTime(updatedAt)
  if (!start || !end || end < start) return null
  return Math.max(0, Math.round((end - start) / 1000))
}

export function computeJobStats(jobId: string, uploads: BatchUploadItem[]): BatchJobStats {
  const items = uploads.filter((item) => (item.job_id || '') === jobId)
  let processed = 0
  let failed = 0
  let queued = 0
  let processing = 0
  const confidences: number[] = []
  const durations: number[] = []
  let lastUploadTime: string | null = null
  let lastProcessedTime: string | null = null
  let latestUploadedFile: string | null = null
  let latestUploadMs = 0

  for (const item of items) {
    const status = (item.status || '').toLowerCase()
    if (status === 'extracted') {
      processed += 1
      const confidence = toNumber(item.extraction_confidence ?? item.extracted_data?.extraction_confidence)
      if (confidence !== null) confidences.push(confidence)
      const processedAt =
        typeof item.extracted_data?.processed_at === 'string'
          ? item.extracted_data.processed_at
          : item.updated_at
      if (parseTime(processedAt) >= parseTime(lastProcessedTime)) {
        lastProcessedTime = processedAt || item.updated_at || null
      }
      const duration = durationSeconds(item.created_at, item.updated_at || item.created_at)
      if (duration !== null) durations.push(duration)
    } else if (status === 'failed') {
      failed += 1
    } else if (status === 'queued') {
      queued += 1
    } else if (status === 'uploaded' || status === 'processing') {
      processing += 1
    } else {
      queued += 1
    }

    const createdMs = parseTime(item.created_at)
    if (createdMs >= latestUploadMs) {
      latestUploadMs = createdMs
      lastUploadTime = item.created_at || null
      latestUploadedFile = item.filename || null
    }
  }

  const total = items.length
  const progressPercent = total === 0 ? 0 : Math.round((processed / total) * 100)

  let pipelineStatus: BatchJobPipelineStatus = 'Empty'
  if (total === 0) {
    pipelineStatus = 'Empty'
  } else if (processing > 0) {
    pipelineStatus = 'Processing'
  } else if (queued > 0) {
    pipelineStatus = 'Queued'
  } else if (failed === total) {
    pipelineStatus = 'Failed'
  } else if (failed > 0) {
    pipelineStatus = 'Partially Failed'
  } else if (processed === total) {
    pipelineStatus = 'Completed'
  } else {
    pipelineStatus = 'Processing'
  }

  return {
    jobId,
    total,
    processed,
    failed,
    queued,
    processing,
    progressPercent,
    averageConfidence:
      confidences.length > 0
        ? Math.round((confidences.reduce((a, b) => a + b, 0) / confidences.length) * 10) / 10
        : null,
    averageProcessingSeconds:
      durations.length > 0
        ? Math.round(durations.reduce((a, b) => a + b, 0) / durations.length)
        : null,
    lastUploadTime,
    lastProcessedTime,
    latestUploadedFile,
    pipelineStatus,
  }
}

export function computeAllJobStats(
  jobs: BatchJob[],
  uploads: BatchUploadItem[],
): Record<string, BatchJobStats> {
  const map: Record<string, BatchJobStats> = {}
  for (const job of jobs) {
    map[job.id] = computeJobStats(job.id, uploads)
  }
  return map
}

export function computeDashboardStats(
  jobs: BatchJob[],
  uploads: BatchUploadItem[],
  jobStats: Record<string, BatchJobStats>,
): BatchDashboardStats {
  const confidences: number[] = []
  let processed = 0
  let failed = 0
  let lastProcessingMs = 0
  let lastProcessingTime: string | null = null

  for (const item of uploads) {
    const status = (item.status || '').toLowerCase()
    if (status === 'extracted') {
      processed += 1
      const confidence = toNumber(item.extraction_confidence ?? item.extracted_data?.extraction_confidence)
      if (confidence !== null) confidences.push(confidence)
      const stamp = item.updated_at || item.created_at
      const ms = parseTime(stamp)
      if (ms >= lastProcessingMs) {
        lastProcessingMs = ms
        lastProcessingTime = stamp || null
      }
    } else if (status === 'failed') {
      failed += 1
    }
  }

  for (const stats of Object.values(jobStats)) {
    const ms = parseTime(stats.lastProcessedTime)
    if (ms >= lastProcessingMs) {
      lastProcessingMs = ms
      lastProcessingTime = stats.lastProcessedTime
    }
  }

  return {
    totalJobs: jobs.length,
    activeJobs: jobs.filter((job) => job.enabled).length,
    disabledJobs: jobs.filter((job) => !job.enabled).length,
    totalUploaded: uploads.length,
    documentsProcessed: processed,
    documentsFailed: failed,
    averageConfidence:
      confidences.length > 0
        ? Math.round((confidences.reduce((a, b) => a + b, 0) / confidences.length) * 10) / 10
        : null,
    lastProcessingTime,
  }
}

export function buildRecentActivity(
  jobs: BatchJob[],
  uploads: BatchUploadItem[],
  runs: BatchRun[],
  limit = 10,
): BatchActivityEvent[] {
  const jobNameById = new Map(jobs.map((job) => [job.id, job.name]))
  const events: BatchActivityEvent[] = []

  const uploadsByJob = new Map<string, BatchUploadItem[]>()
  for (const item of uploads) {
    const jobId = item.job_id || ''
    if (!jobId) continue
    const list = uploadsByJob.get(jobId) || []
    list.push(item)
    uploadsByJob.set(jobId, list)
  }

  for (const [jobId, items] of uploadsByJob) {
    const jobName = jobNameById.get(jobId) || 'Batch Job'
    const sorted = [...items].sort((a, b) => parseTime(b.created_at) - parseTime(a.created_at))
    const latest = sorted[0]
    if (latest) {
      events.push({
        id: `upload-${jobId}-${latest.created_at}`,
        jobId,
        jobName,
        message: `Uploaded ${items.length} document${items.length === 1 ? '' : 's'}`,
        timestamp: latest.created_at,
      })
    }

    const failedItems = items.filter((item) => (item.status || '').toLowerCase() === 'failed')
    if (failedItems.length > 0) {
      const newestFailed = [...failedItems].sort(
        (a, b) => parseTime(b.updated_at) - parseTime(a.updated_at),
      )[0]
      events.push({
        id: `failed-${jobId}-${newestFailed.updated_at}`,
        jobId,
        jobName,
        message: `${failedItems.length} document${failedItems.length === 1 ? '' : 's'} failed`,
        timestamp: newestFailed.updated_at || newestFailed.created_at,
      })
    }

    const allExtracted =
      items.length > 0 && items.every((item) => (item.status || '').toLowerCase() === 'extracted')
    if (allExtracted) {
      const newestDone = [...items].sort(
        (a, b) => parseTime(b.updated_at) - parseTime(a.updated_at),
      )[0]
      events.push({
        id: `done-${jobId}-${newestDone.updated_at}`,
        jobId,
        jobName,
        message: 'Processing completed',
        timestamp: newestDone.updated_at || newestDone.created_at,
      })
    } else if (
      items.some((item) => {
        const status = (item.status || '').toLowerCase()
        return status === 'uploaded' || status === 'queued'
      })
    ) {
      const newestActive = [...items].sort(
        (a, b) => parseTime(b.updated_at) - parseTime(a.updated_at),
      )[0]
      events.push({
        id: `proc-${jobId}-${newestActive.updated_at}`,
        jobId,
        jobName,
        message: 'Processing in progress',
        timestamp: newestActive.updated_at || newestActive.created_at,
      })
    }
  }

  for (const run of runs) {
    events.push({
      id: `run-${run.id}`,
      jobId: run.job_id,
      jobName: run.job_name || jobNameById.get(run.job_id) || 'Batch Job',
      message:
        run.status === 'SUCCESS'
          ? `Scheduled run completed (${run.documents_processed} docs)`
          : `Scheduled run failed`,
      timestamp: run.run_time,
    })
  }

  return events
    .filter((event) => Boolean(event.timestamp))
    .sort((a, b) => parseTime(b.timestamp) - parseTime(a.timestamp))
    .slice(0, limit)
}

export function pipelineStatusClass(status: BatchJobPipelineStatus): string {
  switch (status) {
    case 'Completed':
      return 'ok'
    case 'Processing':
      return 'info'
    case 'Queued':
      return 'queued'
    case 'Failed':
      return 'fail'
    case 'Partially Failed':
      return 'warn'
    case 'Empty':
    default:
      return 'off'
  }
}

export function formatRelativeTime(value: string | null | undefined): string {
  if (!value) return '—'
  const ms = parseTime(value)
  if (!ms) return value
  const delta = Math.max(0, Date.now() - ms)
  const seconds = Math.floor(delta / 1000)
  if (seconds < 45) return 'Just now'
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `${minutes} minute${minutes === 1 ? '' : 's'} ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours} hour${hours === 1 ? '' : 's'} ago`
  const days = Math.floor(hours / 24)
  if (days < 7) return `${days} day${days === 1 ? '' : 's'} ago`
  return new Date(ms).toLocaleString()
}

export function formatDurationSeconds(seconds: number | null): string {
  if (seconds === null || seconds === undefined) return '—'
  if (seconds < 60) return `${seconds}s`
  const mins = Math.floor(seconds / 60)
  const rem = seconds % 60
  return rem ? `${mins}m ${rem}s` : `${mins}m`
}
