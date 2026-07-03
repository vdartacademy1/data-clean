import { useState, useEffect, useCallback } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { analysesApi } from '../../api'
import toast from 'react-hot-toast'
import { BarChart3, Trash2, Eye, Plus } from 'lucide-react'
import { Spinner, EmptyState, SearchInput, ConfirmModal, StatusBadge } from '../../components/ui'
import { format } from 'date-fns'

const TYPE_LABELS = { eda: 'EDA', classification: 'Classification', regression: 'Regression', clustering: 'Clustering' }
const TYPE_COLORS = { eda: 'badge-primary', classification: 'badge-info', regression: 'badge-success', clustering: 'badge-warning' }

export default function Analyses() {
  const [analyses, setAnalyses] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [typeFilter, setTypeFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [deleteId, setDeleteId] = useState(null)
  const [deleting, setDeleting] = useState(false)
  const navigate = useNavigate()

  const fetchAnalyses = useCallback(async () => {
    setLoading(true)
    try {
      const { data } = await analysesApi.list({
        search: search || undefined,
        analysis_type: typeFilter || undefined,
        status: statusFilter || undefined
      })
      setAnalyses(data)
    } finally {
      setLoading(false)
    }
  }, [search, typeFilter, statusFilter])

  useEffect(() => { fetchAnalyses() }, [fetchAnalyses])

  const handleDelete = async () => {
    setDeleting(true)
    try {
      await analysesApi.delete(deleteId)
      toast.success('Analysis deleted')
      setDeleteId(null)
      fetchAnalyses()
    } catch {
      toast.error('Delete failed')
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Analyses</h1>
          <p className="text-sm text-gray-500 mt-1">View and manage your data analyses</p>
        </div>
        <Link to="/datasets" className="btn-primary">
          <Plus className="w-4 h-4" /> New Analysis
        </Link>
      </div>

      <div className="flex gap-3 flex-wrap">
        <div className="flex-1 min-w-48">
          <SearchInput value={search} onChange={setSearch} placeholder="Search analyses..." />
        </div>
        <select className="input w-auto" value={typeFilter} onChange={e => setTypeFilter(e.target.value)}>
          <option value="">All Types</option>
          <option value="eda">EDA</option>
          <option value="classification">Classification</option>
          <option value="regression">Regression</option>
          <option value="clustering">Clustering</option>
        </select>
        <select className="input w-auto" value={statusFilter} onChange={e => setStatusFilter(e.target.value)}>
          <option value="">All Status</option>
          <option value="completed">Completed</option>
          <option value="running">Running</option>
          <option value="failed">Failed</option>
        </select>
      </div>

      {loading ? (
        <div className="flex justify-center py-20"><Spinner size="lg" /></div>
      ) : analyses.length === 0 ? (
        <EmptyState icon={BarChart3} title="No analyses found"
          description="Upload a dataset and run your first analysis"
          action={<Link to="/datasets" className="btn-primary"><Plus className="w-4 h-4" /> Upload Dataset</Link>} />
      ) : (
        <div className="card overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700">
              <tr>
                {['Name', 'Type', 'Status', 'Created', 'Actions'].map(h => (
                  <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
              {analyses.map(a => (
                <tr key={a.id} className="hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors">
                  <td className="px-4 py-3 font-medium">{a.name}</td>
                  <td className="px-4 py-3">
                    <span className={TYPE_COLORS[a.analysis_type] || 'badge-info'}>{TYPE_LABELS[a.analysis_type] || a.analysis_type}</span>
                  </td>
                  <td className="px-4 py-3"><StatusBadge status={a.status} /></td>
                  <td className="px-4 py-3 text-gray-500">{format(new Date(a.created_at), 'MMM d, yyyy HH:mm')}</td>
                  <td className="px-4 py-3">
                    <div className="flex gap-2">
                      <button className="btn-secondary text-xs py-1 px-2" onClick={() => navigate(`/analyses/${a.id}`)}>
                        <Eye className="w-3.5 h-3.5" /> View
                      </button>
                      <button className="btn-danger text-xs py-1 px-2" onClick={() => setDeleteId(a.id)}>
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <ConfirmModal isOpen={!!deleteId} onClose={() => setDeleteId(null)} onConfirm={handleDelete}
        title="Delete Analysis" message="This will permanently delete the analysis and all its results." loading={deleting} />
    </div>
  )
}
