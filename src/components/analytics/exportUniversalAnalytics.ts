import { jsPDF } from 'jspdf'
import * as XLSX from 'xlsx'
import {
  fetchUdiExportBundle,
  logUdiActivity,
  type UdiAnalyticsFilters,
  type UdiExportBundle,
} from '../../api/universalAnalytics'

function downloadBlob(filename: string, content: string | Blob, mime: string) {
  const blob = content instanceof Blob ? content : new Blob([content], { type: mime })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  anchor.click()
  URL.revokeObjectURL(url)
}

function flattenBundle(bundle: UdiExportBundle): Array<Record<string, string | number>> {
  const rows: Array<Record<string, string | number>> = []
  const overview = bundle.overview
  rows.push(
    { section: 'overview', metric: 'total_documents', value: overview.total_documents },
    { section: 'overview', metric: 'documents_today', value: overview.documents_today },
    { section: 'overview', metric: 'documents_this_week', value: overview.documents_this_week },
    { section: 'overview', metric: 'documents_this_month', value: overview.documents_this_month },
    { section: 'overview', metric: 'average_confidence', value: overview.average_confidence },
    { section: 'overview', metric: 'average_processing_ms', value: overview.average_processing_ms },
    { section: 'overview', metric: 'total_pages', value: overview.total_pages },
    { section: 'overview', metric: 'total_words', value: overview.total_words },
  )
  for (const item of bundle.document_types.breakdown) {
    rows.push({
      section: 'document_types',
      metric: item.label,
      value: item.count,
      percentage: item.percentage,
    })
  }
  for (const item of bundle.confidence.average_by_type) {
    rows.push({
      section: 'confidence_by_type',
      metric: item.label,
      value: item.average_confidence,
    })
  }
  rows.push(
    { section: 'banking', metric: 'total_transactions', value: bundle.banking.total_transactions },
    { section: 'banking', metric: 'total_debit', value: bundle.banking.total_debit },
    { section: 'banking', metric: 'total_credit', value: bundle.banking.total_credit },
    {
      section: 'handwritten',
      metric: 'total_handwritten',
      value: bundle.handwritten.total_handwritten,
    },
    { section: 'quality', metric: 'average_quality', value: bundle.quality.average_quality },
  )
  return rows
}

export async function exportUniversalAnalytics(
  filters: UdiAnalyticsFilters,
  format: 'json' | 'csv' | 'excel' | 'pdf',
) {
  const bundle = await fetchUdiExportBundle(filters)
  const stamp = new Date().toISOString().slice(0, 10)
  const base = `universal-intelligence-analytics-${stamp}`

  if (format === 'json') {
    downloadBlob(`${base}.json`, JSON.stringify(bundle, null, 2), 'application/json')
  } else if (format === 'csv') {
    const rows = flattenBundle(bundle)
    const headers = ['section', 'metric', 'value', 'percentage']
    const lines = [
      headers.join(','),
      ...rows.map((row) =>
        headers
          .map((key) => {
            const value = row[key] ?? ''
            const text = String(value)
            return /[",\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text
          })
          .join(','),
      ),
    ]
    downloadBlob(`${base}.csv`, lines.join('\n'), 'text/csv;charset=utf-8')
  } else if (format === 'excel') {
    const rows = flattenBundle(bundle)
    const sheet = XLSX.utils.json_to_sheet(rows)
    const book = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(book, sheet, 'Analytics')
    const types = XLSX.utils.json_to_sheet(bundle.document_types.breakdown)
    XLSX.utils.book_append_sheet(book, types, 'Document Types')
    XLSX.writeFile(book, `${base}.xlsx`)
  } else {
    const doc = new jsPDF()
    let y = 16
    const line = (text: string, size = 11) => {
      doc.setFontSize(size)
      const wrapped = doc.splitTextToSize(text, 180)
      doc.text(wrapped, 14, y)
      y += wrapped.length * (size * 0.45) + 4
      if (y > 280) {
        doc.addPage()
        y = 16
      }
    }
    line('SmartDoc — Universal Intelligence Analytics', 16)
    line(`Generated: ${bundle.generated_at}`, 10)
    line(
      `Filters: period=${filters.period}` +
        (filters.documentType ? `, type=${filters.documentType}` : ''),
      10,
    )
    line(
      `Documents: ${bundle.overview.total_documents} | Confidence: ${bundle.overview.average_confidence}% | Pages: ${bundle.overview.total_pages}`,
    )
    line(
      `Processing avg: ${bundle.overview.average_processing_ms} ms | Words: ${bundle.overview.total_words}`,
    )
    line('Document types:', 12)
    for (const item of bundle.document_types.breakdown) {
      line(`- ${item.label}: ${item.count} (${item.percentage}%)`, 10)
    }
    line(
      `Banking transactions: ${bundle.banking.total_transactions} | Debit: ${bundle.banking.total_debit} | Credit: ${bundle.banking.total_credit}`,
    )
    line(
      `Handwritten docs: ${bundle.handwritten.total_handwritten} | Avg readability: ${bundle.handwritten.average_readability}%`,
    )
    line(
      `Quality avg: ${bundle.quality.average_quality}% | Rotation detections: ${bundle.quality.rotation_detection_count}`,
    )
    doc.save(`${base}.pdf`)
  }

  void logUdiActivity('export_downloaded', 'Export Downloaded', `Universal analytics ${format.toUpperCase()}`)
}
