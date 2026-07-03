import { useState, useEffect, useCallback } from 'react'
import { cleaningApi } from '../../api'
import { Spinner } from '../ui'
import { Search, ChevronUp, ChevronDown, ChevronsUpDown } from 'lucide-react'

export default function DataGrid({ datasetId, sessionId, refreshKey }) {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(false)
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')
  const [searchInput, setSearchInput] = useState('')
  const [sortCol, setSortCol] = useState('')
  const [sortAsc, setSortAsc] = useState(true)
  const [highlight, setHighlight] = useState(['missing', 'outliers'])
  const [hiddenCols, setHiddenCols] = useState([])
  const PAGE_SIZE = 100

  const fetchData = useCallback(async () => {
    if (!sessionId) return
    setLoading(true)
    try {
      const { data: d } = await cleaningApi.preview(datasetId, {
        session_id: sessionId, page, page_size: PAGE_SIZE,
        search, sort_col: sortCol, sort_asc: sortAsc,
        highlight: highlight.join(','),
      })
      setData(d)
    } catch {
      // silent
    } finally {
      setLoading(false)
    }
  }, [datasetId, sessionId, page, search, sortCol, sortAsc, highlight, refreshKey])

  useEffect(() => { fetchData() }, [fetchData])

  const handleSort = (col) => {
    if (sortCol === col) setSortAsc(a => !a)
    else { setSortCol(col); setSortAsc(true) }
  }

  const handleSearch = (e) => {
    e.preventDefault()
    setSearch(searchInput)
    setPage(1)
  }

  const toggleHighlight = (flag) => {
    setHighlight(prev => prev.includes(flag) ? prev.filter(f => f !== flag) : [...prev, flag])
  }

  const visibleCols = data?.columns.filter(c => !hiddenCols.includes(c)) || []

  return (
    <div className="card overflow-hidden flex flex-col">
      {/* Toolbar */}
      <div className="p-3 border-b border-gray-200 dark:border-gray-800 flex flex-wrap gap-2 items-center">
        <form onSubmit={handleSearch} className="flex gap-1">
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400" />
            <input className="input pl-8 py-1.5 text-xs w-48"
              placeholder="Search all columns..."
              value={searchInput} onChange={e => setSearchInput(e.target.value)} />
          </div>
          <button type="submit" className="btn-secondary text-xs py-1.5 px-3">Search</button>
          {search && <button type="button" className="btn-ghost text-xs py-1.5 px-2"
            onClick={() => { setSearch(''); setSearchInput(''); setPage(1) }}>Clear</button>}
        </form>

        <div className="flex gap-1 ml-auto flex-wrap">
          {['missing', 'duplicates', 'outliers'].map(flag => (
            <button key={flag} onClick={() => toggleHighlight(flag)}
              className={`text-xs py-1 px-2 rounded-md border transition-colors ${
                highlight.includes(flag)
                  ? 'bg-primary-600 text-white border-primary-600'
                  : 'border-gray-300 dark:border-gray-700 text-gray-600 dark:text-gray-400'
              }`}>
              {flag === 'missing' ? '🔴 Missing' : flag === 'duplicates' ? '🟡 Duplicates' : '🟠 Outliers'}
            </button>
          ))}
        </div>

        {data && (
          <p className="text-xs text-gray-500 w-full sm:w-auto">
            {data.total.toLocaleString()} rows · Page {data.page}/{data.total_pages}
          </p>
        )}
      </div>

      {/* Column visibility */}
      {data?.columns.length > 0 && (
        <div className="px-3 py-2 border-b border-gray-200 dark:border-gray-800 flex gap-1 flex-wrap">
          <span className="text-xs text-gray-500 mr-1 self-center">Columns:</span>
          {data.columns.map(c => (
            <button key={c} onClick={() => setHiddenCols(prev => prev.includes(c) ? prev.filter(x => x !== c) : [...prev, c])}
              className={`text-xs px-2 py-0.5 rounded border transition-colors ${
                hiddenCols.includes(c)
                  ? 'border-gray-200 dark:border-gray-700 text-gray-400 line-through'
                  : 'border-primary-300 dark:border-primary-700 text-primary-700 dark:text-primary-400 bg-primary-50 dark:bg-primary-900/20'
              }`}>
              {c}
            </button>
          ))}
        </div>
      )}

      {/* Table */}
      <div className="overflow-auto flex-1" style={{ maxHeight: '480px' }}>
        {loading ? (
          <div className="flex justify-center py-12"><Spinner size="lg" /></div>
        ) : !data ? null : (
          <table className="w-full text-xs border-collapse">
            <thead className="sticky top-0 bg-gray-50 dark:bg-gray-800 z-10">
              <tr>
                <th className="px-2 py-2 text-left text-gray-400 font-normal w-10">#</th>
                {visibleCols.map(c => (
                  <th key={c} className="px-2 py-2 text-left font-semibold text-gray-600 dark:text-gray-400 whitespace-nowrap cursor-pointer hover:bg-gray-100 dark:hover:bg-gray-700 select-none"
                    onClick={() => handleSort(c)}>
                    <div className="flex items-center gap-1">
                      <span className="truncate max-w-28">{c}</span>
                      {sortCol === c
                        ? sortAsc ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />
                        : <ChevronsUpDown className="w-3 h-3 opacity-30" />}
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.rows.map((row, ri) => (
                <tr key={row._idx ?? ri} className="hover:bg-gray-50 dark:hover:bg-gray-800/40 border-b border-gray-100 dark:border-gray-800/50">
                  <td className="px-2 py-1.5 text-gray-400">{(page - 1) * PAGE_SIZE + ri + 1}</td>
                  {visibleCols.map(c => {
                    const cell = row[c]
                    const val = cell?.v
                    const isHighlighted = cell?.h
                    const isEmpty = val === null || val === undefined || val === '' || val === 'None'
                    return (
                      <td key={c} className={`px-2 py-1.5 max-w-40 truncate ${
                        isHighlighted
                          ? 'bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400'
                          : isEmpty
                          ? 'bg-yellow-50 dark:bg-yellow-900/10 text-yellow-600 dark:text-yellow-500 italic'
                          : ''
                      }`} title={val ?? ''}>
                        {isEmpty ? <span className="opacity-50">∅</span> : val}
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Pagination */}
      {data && data.total_pages > 1 && (
        <div className="p-3 border-t border-gray-200 dark:border-gray-800 flex items-center justify-between">
          <button className="btn-secondary text-xs py-1 px-3" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}>← Prev</button>
          <div className="flex gap-1">
            {Array.from({ length: Math.min(7, data.total_pages) }, (_, i) => {
              const p = page <= 4 ? i + 1 : page + i - 3
              if (p < 1 || p > data.total_pages) return null
              return (
                <button key={p} onClick={() => setPage(p)}
                  className={`text-xs w-7 h-7 rounded ${p === page ? 'bg-primary-600 text-white' : 'btn-secondary'}`}>
                  {p}
                </button>
              )
            })}
          </div>
          <button className="btn-secondary text-xs py-1 px-3" onClick={() => setPage(p => Math.min(data.total_pages, p + 1))} disabled={page === data.total_pages}>Next →</button>
        </div>
      )}
    </div>
  )
}
