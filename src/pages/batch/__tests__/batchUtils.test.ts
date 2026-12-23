import { describe, expect, it } from 'vitest'
import {
  buildProcessingTimeline,
  computeResultsSummary,
  EMPTY_RESULTS_FILTERS,
  filterResultsItems,
} from '../batchResultsUtils'
import type { BatchUploadItem } from '../../../api/batch'
import { computeJobStats } from '../batchAnalytics'
import { validateBatchFiles } from '../BatchUploadModal'

function sample(overrides: Partial<BatchUploadItem> = {}): BatchUploadItem {
  return {
    id: '1',
    job_id: 'job-1',
    filename: 'policy.pdf',
    content_type: 'application/pdf',
    size_bytes: 1200,
    document_type: 'Insurance',
    status: 'extracted',
    owner_id: 'u1',
    created_by: 'a@b.com',
    created_at: '2026-07-01T10:00:00Z',
    updated_at: '2026-07-01T10:00:05Z',
    extraction_confidence: 92,
    page_count: 3,
    extracted_data: {
      reference_id: 'REF-1',
      extraction_confidence: 92,
      page_count: 3,
      processed_at: '2026-07-01T10:00:05Z',
    },
    ...overrides,
  }
}

describe('filterResultsItems', () => {
  const items = [
    sample({ id: '1', filename: 'a.pdf', status: 'extracted' }),
    sample({ id: '2', filename: 'b.pdf', status: 'failed', extraction_confidence: null, extracted_data: {} }),
    sample({ id: '3', filename: 'claim.pdf', status: 'queued', extraction_confidence: null, extracted_data: {} }),
  ]

  it('filters by search text across filename and extracted fields', () => {
    const result = filterResultsItems(items, { ...EMPTY_RESULTS_FILTERS, search: 'REF-1' })
    expect(result.map((item) => item.id)).toEqual(['1'])
  })

  it('supports onlyFailed / onlySuccessful / onlyQueued', () => {
    expect(filterResultsItems(items, { ...EMPTY_RESULTS_FILTERS, onlyFailed: true })).toHaveLength(1)
    expect(filterResultsItems(items, { ...EMPTY_RESULTS_FILTERS, onlySuccessful: true })).toHaveLength(1)
    expect(filterResultsItems(items, { ...EMPTY_RESULTS_FILTERS, onlyQueued: true })).toHaveLength(1)
  })
})

describe('computeResultsSummary', () => {
  it('aggregates counts and averages', () => {
    const summary = computeResultsSummary([
      sample(),
      sample({ id: '2', status: 'failed', size_bytes: 800, page_count: null, extracted_data: {} }),
    ])
    expect(summary.total).toBe(2)
    expect(summary.successful).toBe(1)
    expect(summary.failed).toBe(1)
    expect(summary.averageConfidence).toBe(92)
    expect(summary.totalPages).toBe(3)
    expect(summary.totalFileSize).toBe(2000)
  })
})

describe('buildProcessingTimeline', () => {
  it('marks finished for extracted documents', () => {
    const steps = buildProcessingTimeline(sample())
    expect(steps.at(-1)?.label).toBe('Finished')
    expect(steps.at(-1)?.status).toBe('done')
  })

  it('marks failed end state', () => {
    const steps = buildProcessingTimeline(sample({ status: 'failed', extracted_data: {} }))
    expect(steps.at(-1)?.label).toBe('Failed')
    expect(steps.at(-1)?.status).toBe('failed')
  })
})

describe('computeJobStats', () => {
  it('returns Empty when no uploads', () => {
    expect(computeJobStats('job-1', []).pipelineStatus).toBe('Empty')
  })

  it('returns Completed when all extracted', () => {
    const stats = computeJobStats('job-1', [sample({ job_id: 'job-1' })])
    expect(stats.pipelineStatus).toBe('Completed')
    expect(stats.progressPercent).toBe(100)
  })
})

describe('validateBatchFiles', () => {
  it('rejects unsupported extensions', () => {
    const file = new File([new Uint8Array([1, 2, 3])], 'x.exe', { type: 'application/octet-stream' })
    expect(validateBatchFiles([file])).toMatch(/Unsupported file type/)
  })

  it('accepts pdf files', () => {
    const file = new File([new Uint8Array([1, 2, 3])], 'x.pdf', { type: 'application/pdf' })
    expect(validateBatchFiles([file])).toBeNull()
  })
})
