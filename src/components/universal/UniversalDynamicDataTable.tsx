import { useMemo, useState } from 'react'
import type { TableData } from '../../api/universalDocuments'

type DynamicDataTableProps = {
  tableData: TableData
  documentName?: string
}

const PAGE_SIZE = 10

function cellText(value: unknown): string {
  if (value == null) return ''
  if (typeof value === 'string') return value
  if (typeof value === 'number' || typeof value === 'boolean') return String(value)
  return JSON.stringify(value)
}

function exportCsv(columns: string[], rows: unknown[][], filename: string) {
  const escape = (value: string) => {
    if (/[",\n]/.test(value)) return `"${value.replaceAll('"', '""')}"`
    return value
  }
  const lines = [
    columns.map(escape).join(','),
    ...rows.map((row) => columns.map((_, index) => escape(cellText(row[index]))).join(',')),
  ]
  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  anchor.click()
  URL.revokeObjectURL(url)
}

export default function UniversalDynamicDataTable({
  tableData,
  documentName = 'extraction',
}: DynamicDataTableProps) {
  const columns = tableData.columns || []
  const [search, setSearch] = useState('')
  const [sortCol, setSortCol] = useState<number | null>(null)
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc')
  const [page, setPage] = useState(1)

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase()
    let rows = [...(tableData.rows || [])]
    if (query) {
      rows = rows.filter((row) =>
        row.some((cell) => cellText(cell).toLowerCase().includes(query)),
      )
    }
    if (sortCol != null) {
      rows.sort((a, b) => {
        const left = cellText(a[sortCol]).toLowerCase()
        const right = cellText(b[sortCol]).toLowerCase()
        if (left < right) return sortDir === 'asc' ? -1 : 1
        if (left > right) return sortDir === 'asc' ? 1 : -1
        return 0
      })
    }
    return rows
  }, [tableData.rows, search, sortCol, sortDir])

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const currentPage = Math.min(page, totalPages)
  const pageRows = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE)

  function toggleSort(index: number) {
    if (sortCol === index) {
      setSortDir((dir) => (dir === 'asc' ? 'desc' : 'asc'))
    } else {
      setSortCol(index)
      setSortDir('asc')
    }
  }

  if (!columns.length) {
    return (
      <section className="udi-table-section">
        <div className="udi-section-head">
          <h3>Dynamic Data Table</h3>
          <p>No tabular structure was generated for this document.</p>
        </div>
        <div className="udi-empty-soft">The model returned structured fields without a row collection.</div>
      </section>
    )
  }

  return (
    <section className="udi-table-section" aria-labelledby="udi-table-title">
      <div className="udi-section-head udi-table-toolbar">
        <div>
          <h3 id="udi-table-title">Dynamic Data Table</h3>
          <p>Runtime schema from AI — searchable, sortable, exportable.</p>
        </div>
        <div className="udi-table-actions">
          <input
            className="udi-search"
            type="search"
            placeholder="Search rows…"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value)
              setPage(1)
            }}
          />
          <button
            type="button"
            className="udi-btn udi-btn-secondary"
            onClick={() =>
              exportCsv(columns, filtered, `${documentName.replace(/\.[^.]+$/, '') || 'extraction'}.csv`)
            }
          >
            Export CSV
          </button>
        </div>
      </div>

      <div className="udi-table-shell">
        <table className="udi-table">
          <thead>
            <tr>
              {columns.map((column, index) => (
                <th key={`${column}-${index}`}>
                  <button type="button" className="udi-th-btn" onClick={() => toggleSort(index)}>
                    <span>{column.replaceAll('_', ' ')}</span>
                    <span className="udi-sort-hint" aria-hidden>
                      {sortCol === index ? (sortDir === 'asc' ? '↑' : '↓') : '↕'}
                    </span>
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {pageRows.length ? (
              pageRows.map((row, rowIndex) => (
                <tr key={`row-${(currentPage - 1) * PAGE_SIZE + rowIndex}`}>
                  {columns.map((_, colIndex) => (
                    <td key={`cell-${rowIndex}-${colIndex}`}>{cellText(row[colIndex])}</td>
                  ))}
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={columns.length} className="udi-table-empty">
                  No rows match your search.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="udi-pagination">
        <span>
          {filtered.length} row{filtered.length === 1 ? '' : 's'} · page {currentPage} of {totalPages}
        </span>
        <div className="udi-pagination-btns">
          <button
            type="button"
            className="udi-btn udi-btn-ghost"
            disabled={currentPage <= 1}
            onClick={() => setPage((value) => Math.max(1, value - 1))}
          >
            Previous
          </button>
          <button
            type="button"
            className="udi-btn udi-btn-ghost"
            disabled={currentPage >= totalPages}
            onClick={() => setPage((value) => Math.min(totalPages, value + 1))}
          >
            Next
          </button>
        </div>
      </div>
    </section>
  )
}
