import {
  downloadTextFile,
  tableToCsv,
  type UniversalUploadResponse,
} from '../../api/universalDocuments'

type ExportBarProps = {
  result: UniversalUploadResponse
}

export default function UniversalExportBar({ result }: ExportBarProps) {
  const base = (result.document_name || 'extraction').replace(/\.[^.]+$/, '') || 'extraction'

  function exportJson() {
    downloadTextFile(
      `${base}.json`,
      JSON.stringify(
        {
          document_type: result.document_type,
          confidence: result.confidence,
          structured_data: result.structured_data,
          key_highlights: result.key_highlights,
          entities: result.entities,
          cleaned_text: result.cleaned_text,
        },
        null,
        2,
      ),
      'application/json',
    )
  }

  function exportCsv() {
    const csv = tableToCsv(result.table_data || { columns: [], rows: [] })
    downloadTextFile(`${base}.csv`, csv || 'field,value\n', 'text/csv;charset=utf-8')
  }

  function exportTxt() {
    const text = result.cleaned_text || result.raw_text || ''
    downloadTextFile(`${base}.txt`, text, 'text/plain;charset=utf-8')
  }

  return (
    <section className="udi-export udi-panel-animate" aria-label="Export options">
      <div>
        <h3>Export</h3>
        <p>Download structured data or cleaned text for downstream workflows.</p>
      </div>
      <div className="udi-export-actions">
        <button type="button" className="udi-btn udi-btn-secondary" onClick={exportJson}>
          Export JSON
        </button>
        <button type="button" className="udi-btn udi-btn-secondary" onClick={exportCsv}>
          Export CSV
        </button>
        <button type="button" className="udi-btn udi-btn-secondary" onClick={exportTxt}>
          Export TXT
        </button>
      </div>
    </section>
  )
}
