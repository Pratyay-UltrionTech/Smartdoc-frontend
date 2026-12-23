/** Download original batch upload files (single, multi, or ZIP). */

import JSZip from 'jszip'
import { fetchBatchUploadFileObjectUrl, type BatchUploadItem } from '../../api/batch'

function triggerDownload(objectUrl: string, filename: string) {
  const anchor = document.createElement('a')
  anchor.href = objectUrl
  anchor.download = filename
  anchor.click()
}

export async function downloadUploadFiles(
  items: BatchUploadItem[],
  options?: { zipName?: string },
): Promise<{ downloaded: number; skipped: number }> {
  const withFiles = items.filter((item) => item.has_file)
  if (withFiles.length === 0) {
    return { downloaded: 0, skipped: items.length }
  }

  if (withFiles.length === 1) {
    const file = await fetchBatchUploadFileObjectUrl(withFiles[0].id)
    triggerDownload(file.objectUrl, withFiles[0].filename || file.filename)
    URL.revokeObjectURL(file.objectUrl)
    return { downloaded: 1, skipped: items.length - 1 }
  }

  try {
    const zip = new JSZip()
    const usedNames = new Set<string>()
    for (const item of withFiles) {
      const file = await fetchBatchUploadFileObjectUrl(item.id)
      const response = await fetch(file.objectUrl)
      const blob = await response.blob()
      URL.revokeObjectURL(file.objectUrl)
      let name = item.filename || file.filename || 'document'
      if (usedNames.has(name)) {
        const stamp = item.id.slice(-6)
        name = `${stamp}_${name}`
      }
      usedNames.add(name)
      zip.file(name, blob)
    }
    const content = await zip.generateAsync({ type: 'blob' })
    const url = URL.createObjectURL(content)
    triggerDownload(url, options?.zipName || 'batch-documents.zip')
    URL.revokeObjectURL(url)
    return { downloaded: withFiles.length, skipped: items.length - withFiles.length }
  } catch {
    // Fallback: individual downloads if ZIP fails.
    let downloaded = 0
    for (const item of withFiles) {
      try {
        const file = await fetchBatchUploadFileObjectUrl(item.id)
        triggerDownload(file.objectUrl, item.filename || file.filename)
        URL.revokeObjectURL(file.objectUrl)
        downloaded += 1
        await new Promise((resolve) => window.setTimeout(resolve, 250))
      } catch {
        // skip
      }
    }
    return { downloaded, skipped: items.length - downloaded }
  }
}
