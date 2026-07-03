import { AlertTriangle, CheckCircle, Info, XCircle } from 'lucide-react'

const SEV_COLOR = {
  High:   'bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800 text-red-700 dark:text-red-400',
  Medium: 'bg-yellow-50 dark:bg-yellow-900/20 border-yellow-200 dark:border-yellow-800 text-yellow-700 dark:text-yellow-400',
  Low:    'bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-400',
}
const SEV_ICON = {
  High:   <XCircle className="w-4 h-4 flex-shrink-0" />,
  Medium: <AlertTriangle className="w-4 h-4 flex-shrink-0" />,
  Low:    <Info className="w-4 h-4 flex-shrink-0" />,
}

export function QualityScore({ score }) {
  const color = score >= 80 ? '#10b981' : score >= 50 ? '#f59e0b' : '#ef4444'
  const r = 54, circ = 2 * Math.PI * r
  const dash = (score / 100) * circ
  return (
    <div className="card p-6 flex flex-col items-center justify-center">
      <p className="text-sm font-semibold text-gray-500 mb-3">Data Quality Score</p>
      <div className="relative w-36 h-36">
        <svg className="w-full h-full -rotate-90" viewBox="0 0 120 120">
          <circle cx="60" cy="60" r={r} fill="none" stroke="#e5e7eb" strokeWidth="10" />
          <circle cx="60" cy="60" r={r} fill="none" stroke={color} strokeWidth="10"
            strokeDasharray={`${dash} ${circ}`} strokeLinecap="round"
            style={{ transition: 'stroke-dasharray 0.8s ease' }} />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-3xl font-bold" style={{ color }}>{score}</span>
          <span className="text-xs text-gray-500">/ 100</span>
        </div>
      </div>
      <p className="mt-3 text-sm font-medium" style={{ color }}>
        {score >= 80 ? 'Good Quality' : score >= 50 ? 'Needs Cleaning' : 'Poor Quality'}
      </p>
    </div>
  )
}

export function SummaryCards({ summary }) {
  const cards = [
    { label: 'Total Rows',     value: summary.rows?.toLocaleString(),            bad: false },
    { label: 'Total Columns',  value: summary.columns,                            bad: false },
    { label: 'Missing Values', value: summary.total_missing?.toLocaleString(),    bad: summary.total_missing > 0 },
    { label: 'Missing %',      value: `${summary.missing_pct}%`,                  bad: summary.missing_pct > 10 },
    { label: 'Duplicate Rows', value: summary.duplicate_rows,                     bad: summary.duplicate_rows > 0 },
    { label: 'Duplicate Cols', value: summary.duplicate_columns,                  bad: summary.duplicate_columns > 0 },
    { label: 'Empty Rows',     value: summary.empty_rows,                         bad: summary.empty_rows > 0 },
    { label: 'Total Issues',   value: summary.total_issues,                       bad: summary.total_issues > 0 },
  ]
  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
      {cards.map(c => (
        <div key={c.label} className="card p-4 text-center">
          <p className={`text-2xl font-bold ${c.bad ? 'text-red-500' : 'text-green-600'}`}>{c.value ?? '0'}</p>
          <p className="text-xs text-gray-500 mt-1">{c.label}</p>
        </div>
      ))}
    </div>
  )
}

export function IssueList({ issues, onFix }) {
  if (!issues?.length) return (
    <div className="card p-8 text-center">
      <CheckCircle className="w-10 h-10 text-green-500 mx-auto mb-2" />
      <p className="font-medium text-green-600">No issues detected — dataset looks clean!</p>
    </div>
  )
  const grouped = { High: [], Medium: [], Low: [] }
  issues.forEach(i => grouped[i.severity]?.push(i))
  return (
    <div className="space-y-2">
      {['High', 'Medium', 'Low'].flatMap(sev =>
        grouped[sev].map((issue, idx) => (
          <div key={`${sev}-${idx}`} className={`flex items-start gap-3 p-3 rounded-lg border ${SEV_COLOR[sev]}`}>
            {SEV_ICON[sev]}
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-semibold text-xs uppercase tracking-wide">{sev}</span>
                {issue.column !== '__dataset__' && (
                  <code className="text-xs bg-black/10 dark:bg-white/10 px-1.5 py-0.5 rounded">{issue.column}</code>
                )}
                <span className="text-xs opacity-75">{issue.affected_rows} rows</span>
              </div>
              <p className="text-sm mt-0.5">{issue.description}</p>
              <p className="text-xs opacity-75 mt-0.5">Fix: {issue.recommended_fix}</p>
            </div>
            {onFix && (
              <button className="btn-secondary text-xs py-1 px-2 flex-shrink-0"
                onClick={() => onFix(issue)}>
                Auto Fix
              </button>
            )}
          </div>
        ))
      )}
    </div>
  )
}

export function CategorySuggestions({ suggestions, onAccept, onReject }) {
  if (!suggestions?.length) return null
  return (
    <div className="space-y-3">
      <h3 className="font-semibold text-sm">Category Inconsistencies ({suggestions.length})</h3>
      {suggestions.map((s, i) => (
        <div key={i} className="card p-4">
          <div className="flex items-center justify-between mb-2 flex-wrap gap-2">
            <div>
              <code className="text-xs bg-primary-50 dark:bg-primary-900/20 text-primary-700 dark:text-primary-400 px-2 py-0.5 rounded">{s.column}</code>
              <span className="text-xs text-gray-500 ml-2">{s.total_affected} rows affected</span>
            </div>
            <div className="flex gap-2">
              <button className="btn-primary text-xs py-1 px-3" onClick={() => onAccept(s)}>Accept</button>
              <button className="btn-secondary text-xs py-1 px-3" onClick={() => onReject(i)}>Reject</button>
            </div>
          </div>
          <div className="flex items-center gap-2 flex-wrap text-sm">
            <div className="flex gap-1 flex-wrap">
              {s.variants.map(v => (
                <span key={v} className="bg-gray-100 dark:bg-gray-800 px-2 py-0.5 rounded text-xs">
                  {v} <span className="text-gray-400">({s.counts[v]})</span>
                </span>
              ))}
            </div>
            <span className="text-gray-400 mx-1">→</span>
            <span className="font-semibold text-primary-600">{s.suggested_value}</span>
          </div>
        </div>
      ))}
    </div>
  )
}

export function ComparisonPanel({ data }) {
  if (!data) return null
  const metrics = [
    { label: 'Rows',           before: data.original_rows,     after: data.cleaned_rows,     delta: data.rows_removed },
    { label: 'Columns',        before: data.original_columns,  after: data.cleaned_columns,  delta: data.columns_removed },
    { label: 'Missing Values', before: data.missing_before,    after: data.missing_after,    delta: data.missing_fixed },
    { label: 'Duplicates',     before: data.duplicates_before, after: data.duplicates_after, delta: data.duplicates_removed },
    { label: 'Quality Score',  before: data.score_before,      after: data.score_after,      delta: +(data.score_after - data.score_before).toFixed(1), isScore: true },
  ]
  return (
    <div className="card overflow-hidden">
      <div className="p-4 border-b border-gray-200 dark:border-gray-800">
        <h3 className="font-semibold">Before vs After Comparison</h3>
      </div>
      <table className="w-full text-sm">
        <thead className="bg-gray-50 dark:bg-gray-800">
          <tr>{['Metric','Before','After','Change'].map(h => (
            <th key={h} className="px-4 py-2 text-left text-xs font-semibold text-gray-500 uppercase">{h}</th>
          ))}</tr>
        </thead>
        <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
          {metrics.map(m => (
            <tr key={m.label}>
              <td className="px-4 py-2 font-medium">{m.label}</td>
              <td className="px-4 py-2 text-gray-500">{m.before}</td>
              <td className="px-4 py-2 font-semibold">{m.after}</td>
              <td className="px-4 py-2">
                <span className={`text-xs font-medium ${
                  m.isScore
                    ? m.delta > 0 ? 'text-green-600' : m.delta < 0 ? 'text-red-500' : 'text-gray-400'
                    : m.delta > 0 ? 'text-green-600' : 'text-gray-400'
                }`}>
                  {m.delta > 0 ? (m.isScore ? `+${m.delta}` : `−${m.delta}`) : m.delta < 0 ? `+${Math.abs(m.delta)}` : '—'}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function HistoryPanel({ history, onUndo, onRedo, canUndo, canRedo }) {
  return (
    <div className="card p-4">
      <div className="flex items-center justify-between mb-3">
        <h3 className="font-semibold text-sm">Cleaning History ({history.length})</h3>
        <div className="flex gap-2">
          <button className="btn-secondary text-xs py-1 px-2" onClick={onUndo} disabled={!canUndo}>↩ Undo</button>
          <button className="btn-secondary text-xs py-1 px-2" onClick={onRedo} disabled={!canRedo}>↪ Redo</button>
        </div>
      </div>
      {history.length === 0 ? (
        <p className="text-xs text-gray-500 text-center py-4">No operations applied yet</p>
      ) : (
        <div className="space-y-1.5 max-h-64 overflow-y-auto pr-1">
          {[...history].reverse().map((h, i) => (
            <div key={h.id} className={`flex items-start gap-2 p-2 rounded-lg text-xs ${i === 0 ? 'bg-primary-50 dark:bg-primary-900/20' : 'bg-gray-50 dark:bg-gray-800'}`}>
              <span className="text-gray-400 flex-shrink-0 mt-0.5">{history.length - i}.</span>
              <div className="flex-1 min-w-0">
                <p className="font-medium truncate">{h.description}</p>
                <p className="text-gray-400">{h.rows_before} → {h.rows_after} rows · {new Date(h.timestamp).toLocaleTimeString()}</p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
