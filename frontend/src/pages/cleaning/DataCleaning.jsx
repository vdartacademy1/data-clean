import { useState, useEffect, useCallback, useRef } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { datasetsApi, cleaningApi } from '../../api'
import toast from 'react-hot-toast'
import { ArrowLeft, RefreshCw, Download, RotateCcw, Sparkles } from 'lucide-react'
import { Spinner } from '../../components/ui'
import {
  QualityScore, SummaryCards, IssueList,
  CategorySuggestions, ComparisonPanel, HistoryPanel
} from '../../components/cleaning/QualityPanels'
import DataGrid from '../../components/cleaning/DataGrid'
import CleaningPanel from '../../components/cleaning/CleaningPanel'
import ColumnProfiler from '../../components/cleaning/ColumnProfiler'

const TABS = [
  { id: 'scan',    label: '🔍 Quality Scan' },
  { id: 'clean',   label: '🧹 Clean Data' },
  { id: 'grid',    label: '📊 Data Grid' },
  { id: 'profile', label: '📋 Column Profiles' },
  { id: 'compare', label: '⚖️ Before vs After' },
  { id: 'history', label: '🕐 History' },
]

export default function DataCleaning() {
  const { id } = useParams()
  const navigate = useNavigate()

  const [dataset, setDataset]         = useState(null)
  const [scanData, setScanData]       = useState(null)
  const [sessionId, setSessionId]     = useState(null)
  const [comparison, setComparison]   = useState(null)
  const [history, setHistory]         = useState([])
  const [suggestions, setSuggestions] = useState([])
  const [tab, setTab]                 = useState('scan')
  const [scanning, setScanning]       = useState(false)
  const [initializing, setInitializing] = useState(true)
  const [gridKey, setGridKey]         = useState(0)
  const [exporting, setExporting]     = useState(null)

  // ── init ────────────────────────────────────────────────────────────────
  useEffect(() => {
    const init = async () => {
      try {
        const { data: ds } = await datasetsApi.get(id)
        setDataset(ds)
        const { data: sess } = await cleaningApi.session(id)
        setSessionId(sess.session_id)
        await doScan()
      } catch {
        toast.error('Failed to initialize cleaning session')
      } finally {
        setInitializing(false)
      }
    }
    init()
  }, [id])

  const doScan = useCallback(async () => {
    setScanning(true)
    try {
      const { data } = await cleaningApi.scan(id)
      setScanData(data)
      setSuggestions(data.category_suggestions || [])
    } catch {
      toast.error('Scan failed')
    } finally {
      setScanning(false)
    }
  }, [id])

  const refreshComparison = useCallback(async (sid) => {
    if (!sid) return
    try {
      const { data } = await cleaningApi.comparison(id, sid)
      setComparison(data)
    } catch {}
  }, [id])

  const refreshHistory = useCallback(async (sid) => {
    if (!sid) return
    try {
      const { data } = await cleaningApi.history(id, sid)
      setHistory(data)
    } catch {}
  }, [id])

  // ── apply operation ──────────────────────────────────────────────────────
  const handleApply = useCallback(async (op, params) => {
    if (!sessionId) return
    try {
      const { data } = await cleaningApi.apply(id, { session_id: sessionId, operation: op, params })
      toast.success(data.message)
      setGridKey(k => k + 1)
      await Promise.all([refreshHistory(sessionId), refreshComparison(sessionId)])
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Operation failed')
      throw err
    }
  }, [id, sessionId, refreshHistory, refreshComparison])

  // ── auto-fix from issue card ─────────────────────────────────────────────
  const handleAutoFix = useCallback(async (issue) => {
    const col = issue.column
    const desc = issue.description.toLowerCase()
    let op = null, params = {}

    if (col === '__dataset__') {
      if (desc.includes('duplicate rows'))    { op = 'remove_duplicate_rows';    params = {} }
      else if (desc.includes('duplicate col')){ op = 'remove_duplicate_columns'; params = {} }
      else if (desc.includes('empty rows'))   { op = 'remove_empty_rows';        params = {} }
    } else {
      if (desc.includes('missing'))           { op = 'fill_missing';  params = { method: 'median', column: col } }
      else if (desc.includes('blank string')) { op = 'replace_values'; params = { column: col, find: '', replace: 'Unknown' } }
      else if (desc.includes('leading') || desc.includes('trailing')) { op = 'trim_spaces'; params = { columns: [col] } }
      else if (desc.includes('special char')) { op = 'remove_special_chars'; params = { columns: [col] } }
      else if (desc.includes('outlier'))      { op = 'handle_outliers'; params = { column: col, method: 'iqr', action: 'median' } }
      else if (desc.includes('invalid email')){ op = 'remove_invalid_emails'; params = { column: col } }
      else if (desc.includes('invalid phone')){ op = 'remove_invalid_phones'; params = { column: col } }
      else if (desc.includes('constant'))     { op = 'remove_constant_columns'; params = {} }
      else if (desc.includes('capitalisation')){ op = 'to_titlecase'; params = { columns: [col] } }
      else if (desc.includes('numeric values stored as text')) { op = 'change_dtype'; params = { column: col, dtype: 'float' } }
    }

    if (!op) { toast('No automatic fix available for this issue', { icon: 'ℹ️' }); return }
    await handleApply(op, params)
  }, [handleApply])

  // ── category suggestion accept ───────────────────────────────────────────
  const handleAcceptSuggestion = useCallback(async (s) => {
    const mapping = {}
    s.variants.forEach(v => { mapping[v] = s.suggested_value })
    await handleApply('standardize_categories', { column: s.column, mapping })
    setSuggestions(prev => prev.filter(x => !(x.column === s.column && x.suggested_value === s.suggested_value)))
  }, [handleApply])

  // ── undo / redo ──────────────────────────────────────────────────────────
  const handleUndo = async () => {
    try {
      await cleaningApi.undo(id, sessionId)
      setGridKey(k => k + 1)
      await Promise.all([refreshHistory(sessionId), refreshComparison(sessionId)])
      toast.success('Undo successful')
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Nothing to undo')
    }
  }

  const handleRedo = async () => {
    try {
      await cleaningApi.redo(id, sessionId)
      setGridKey(k => k + 1)
      await Promise.all([refreshHistory(sessionId), refreshComparison(sessionId)])
      toast.success('Redo successful')
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Nothing to redo')
    }
  }

  // ── reset ────────────────────────────────────────────────────────────────
  const handleReset = async () => {
    try {
      await cleaningApi.resetSession(id)
      const { data: sess } = await cleaningApi.session(id)
      setSessionId(sess.session_id)
      setHistory([])
      setComparison(null)
      setGridKey(k => k + 1)
      toast.success('Dataset reset to original')
    } catch {
      toast.error('Reset failed')
    }
  }

  // ── export ───────────────────────────────────────────────────────────────
  const handleExport = async (fmt) => {
    setExporting(fmt)
    try {
      const { data: blob } = await cleaningApi.export(id, sessionId, fmt)
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `cleaned_${dataset?.name || 'dataset'}.${fmt === 'excel' ? 'xlsx' : 'csv'}`
      a.click()
      URL.revokeObjectURL(url)
      toast.success('Export downloaded!')
    } catch {
      toast.error('Export failed')
    } finally {
      setExporting(null)
    }
  }

  // ── tab change side-effects ──────────────────────────────────────────────
  useEffect(() => {
    if (tab === 'compare' && sessionId) refreshComparison(sessionId)
    if (tab === 'history' && sessionId) refreshHistory(sessionId)
  }, [tab, sessionId])

  if (initializing) return <div className="flex justify-center py-20"><Spinner size="lg" /></div>

  const colProfiles = scanData?.column_profiles || []
  const colInfoForPanel = colProfiles.map(p => ({ name: p.name, dtype: p.dtype }))

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center gap-3 flex-wrap">
        <button className="btn-ghost p-2" onClick={() => navigate(`/datasets/${id}`)}>
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div className="flex-1 min-w-0">
          <h1 className="text-xl font-bold truncate">Data Cleaning — {dataset?.name}</h1>
          <p className="text-xs text-gray-500">{dataset?.original_filename} · {dataset?.rows?.toLocaleString()} rows · {dataset?.columns} columns</p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <button className="btn-secondary text-xs py-1.5 px-3" onClick={doScan} disabled={scanning}>
            {scanning ? <Spinner size="sm" /> : <RefreshCw className="w-3.5 h-3.5" />} Re-scan
          </button>
          <button className="btn-secondary text-xs py-1.5 px-3" onClick={handleReset}>
            <RotateCcw className="w-3.5 h-3.5" /> Reset
          </button>
          <button className="btn-secondary text-xs py-1.5 px-3" onClick={() => handleExport('csv')} disabled={!!exporting}>
            {exporting === 'csv' ? <Spinner size="sm" /> : <Download className="w-3.5 h-3.5" />} CSV
          </button>
          <button className="btn-secondary text-xs py-1.5 px-3" onClick={() => handleExport('excel')} disabled={!!exporting}>
            {exporting === 'excel' ? <Spinner size="sm" /> : <Download className="w-3.5 h-3.5" />} Excel
          </button>
        </div>
      </div>

      {/* Quality score + summary always visible */}
      {scanData && (
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
          <QualityScore score={scanData.summary.quality_score} />
          <div className="lg:col-span-3">
            <SummaryCards summary={scanData.summary} />
          </div>
        </div>
      )}

      {/* Tabs */}
      <div className="flex gap-0.5 border-b border-gray-200 dark:border-gray-800 overflow-x-auto">
        {TABS.map(t => (
          <button key={t.id} onClick={() => setTab(t.id)}
            className={`px-4 py-2.5 text-xs font-medium border-b-2 whitespace-nowrap transition-colors ${
              tab === t.id
                ? 'border-primary-600 text-primary-600'
                : 'border-transparent text-gray-500 hover:text-gray-700 dark:hover:text-gray-300'
            }`}>
            {t.label}
          </button>
        ))}
      </div>

      {/* ── SCAN TAB ─────────────────────────────────────────────────────── */}
      {tab === 'scan' && (
        <div className="space-y-4">
          {scanning ? (
            <div className="flex flex-col items-center py-16 gap-3">
              <Spinner size="lg" />
              <p className="text-sm text-gray-500">Scanning dataset for quality issues...</p>
            </div>
          ) : scanData ? (
            <>
              <IssueList issues={scanData.issues} onFix={handleAutoFix} />
              {suggestions.length > 0 && (
                <CategorySuggestions
                  suggestions={suggestions}
                  onAccept={handleAcceptSuggestion}
                  onReject={i => setSuggestions(prev => prev.filter((_, idx) => idx !== i))}
                />
              )}
              {scanData.high_corr_pairs?.length > 0 && (
                <div className="card p-4">
                  <h3 className="font-semibold text-sm mb-3">Highly Correlated Column Pairs</h3>
                  <div className="space-y-1">
                    {scanData.high_corr_pairs.map((p, i) => (
                      <div key={i} className="flex items-center justify-between text-xs p-2 bg-gray-50 dark:bg-gray-800 rounded-lg">
                        <span><code>{p.col1}</code> ↔ <code>{p.col2}</code></span>
                        <span className="font-semibold text-yellow-600">r = {p.correlation}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="card p-8 text-center">
              <Sparkles className="w-10 h-10 text-primary-400 mx-auto mb-3" />
              <p className="font-medium">Click Re-scan to analyze your dataset</p>
            </div>
          )}
        </div>
      )}

      {/* ── CLEAN TAB ────────────────────────────────────────────────────── */}
      {tab === 'clean' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="lg:col-span-1 space-y-2">
            <CleaningPanel columns={colInfoForPanel} onApply={handleApply} />
          </div>
          <div className="lg:col-span-2 space-y-4">
            <HistoryPanel
              history={history}
              onUndo={handleUndo}
              onRedo={handleRedo}
              canUndo={history.length > 0}
              canRedo={false}
            />
            {sessionId && (
              <DataGrid datasetId={id} sessionId={sessionId} refreshKey={gridKey} />
            )}
          </div>
        </div>
      )}

      {/* ── GRID TAB ─────────────────────────────────────────────────────── */}
      {tab === 'grid' && sessionId && (
        <DataGrid datasetId={id} sessionId={sessionId} refreshKey={gridKey} />
      )}

      {/* ── PROFILE TAB ──────────────────────────────────────────────────── */}
      {tab === 'profile' && (
        <ColumnProfiler profiles={colProfiles} />
      )}

      {/* ── COMPARE TAB ──────────────────────────────────────────────────── */}
      {tab === 'compare' && (
        <div className="space-y-4">
          <ComparisonPanel data={comparison} />
          {!comparison && (
            <div className="card p-8 text-center text-gray-500 text-sm">
              Apply at least one cleaning operation to see the comparison.
            </div>
          )}
        </div>
      )}

      {/* ── HISTORY TAB ──────────────────────────────────────────────────── */}
      {tab === 'history' && (
        <HistoryPanel
          history={history}
          onUndo={handleUndo}
          onRedo={handleRedo}
          canUndo={history.length > 0}
          canRedo={false}
        />
      )}
    </div>
  )
}
