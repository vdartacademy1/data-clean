import { useState, useEffect } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { datasetsApi, analysesApi } from '../../api'
import toast from 'react-hot-toast'
import { ArrowLeft, BarChart3, Table, Info, Sparkles } from 'lucide-react'
import { Spinner, StatusBadge, Modal } from '../../components/ui'

function AnalysisLaunchModal({ dataset, onClose, onSuccess }) {
  const [form, setForm] = useState({ name: '', analysis_type: 'eda', config: {} })
  const [loading, setLoading] = useState(false)
  const numericCols = (dataset.column_info || []).filter(c => ['int64', 'float64'].includes(c.dtype)).map(c => c.name)
  const allCols = (dataset.column_info || []).map(c => c.name)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setLoading(true)
    try {
      const { data } = await analysesApi.create({ ...form, dataset_id: dataset.id })
      toast.success('Analysis started!')
      onSuccess(data.id)
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Failed to start analysis')
    } finally {
      setLoading(false)
    }
  }

  return (
    <Modal isOpen onClose={onClose} title="Run New Analysis" size="md">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="label">Analysis Name</label>
          <input className="input" value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))} required placeholder="e.g. Sales EDA 2024" />
        </div>
        <div>
          <label className="label">Analysis Type</label>
          <select className="input" value={form.analysis_type} onChange={e => setForm(p => ({ ...p, analysis_type: e.target.value, config: {} }))}>
            <option value="eda">Exploratory Data Analysis (EDA)</option>
            <option value="classification">Classification</option>
            <option value="regression">Regression</option>
            <option value="clustering">Clustering</option>
          </select>
        </div>

        {form.analysis_type === 'classification' && (
          <>
            <div>
              <label className="label">Target Column</label>
              <select className="input" onChange={e => setForm(p => ({ ...p, config: { ...p.config, target_column: e.target.value } }))}>
                <option value="">Select target column</option>
                {allCols.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label className="label">Algorithm</label>
              <select className="input" onChange={e => setForm(p => ({ ...p, config: { ...p.config, algorithm: e.target.value } }))}>
                <option value="random_forest">Random Forest</option>
                <option value="logistic_regression">Logistic Regression</option>
                <option value="gradient_boosting">Gradient Boosting</option>
              </select>
            </div>
          </>
        )}

        {form.analysis_type === 'regression' && (
          <>
            <div>
              <label className="label">Target Column (numeric)</label>
              <select className="input" onChange={e => setForm(p => ({ ...p, config: { ...p.config, target_column: e.target.value } }))}>
                <option value="">Select target column</option>
                {numericCols.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label className="label">Algorithm</label>
              <select className="input" onChange={e => setForm(p => ({ ...p, config: { ...p.config, algorithm: e.target.value } }))}>
                <option value="random_forest">Random Forest</option>
                <option value="linear_regression">Linear Regression</option>
                <option value="ridge">Ridge Regression</option>
              </select>
            </div>
          </>
        )}

        {form.analysis_type === 'clustering' && (
          <>
            <div>
              <label className="label">Algorithm</label>
              <select className="input" onChange={e => setForm(p => ({ ...p, config: { ...p.config, algorithm: e.target.value } }))}>
                <option value="kmeans">K-Means</option>
                <option value="dbscan">DBSCAN</option>
              </select>
            </div>
            <div>
              <label className="label">Number of Clusters</label>
              <input className="input" type="number" min={2} max={20} defaultValue={3}
                onChange={e => setForm(p => ({ ...p, config: { ...p.config, n_clusters: parseInt(e.target.value) } }))} />
            </div>
          </>
        )}

        <div className="flex gap-3 justify-end pt-2">
          <button type="button" className="btn-secondary" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn-primary" disabled={loading}>
            {loading ? <Spinner size="sm" /> : 'Start Analysis'}
          </button>
        </div>
      </form>
    </Modal>
  )
}

export default function DatasetDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [dataset, setDataset] = useState(null)
  const [preview, setPreview] = useState(null)
  const [tab, setTab] = useState('info')
  const [showAnalysis, setShowAnalysis] = useState(false)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    Promise.all([datasetsApi.get(id), datasetsApi.preview(id, 50)])
      .then(([d, p]) => { setDataset(d.data); setPreview(p.data) })
      .catch(() => toast.error('Failed to load dataset'))
      .finally(() => setLoading(false))
  }, [id])

  if (loading) return <div className="flex justify-center py-20"><Spinner size="lg" /></div>
  if (!dataset) return <p className="text-center py-20 text-gray-500">Dataset not found</p>

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <button className="btn-ghost p-2" onClick={() => navigate('/datasets')}><ArrowLeft className="w-5 h-5" /></button>
        <div className="flex-1">
          <h1 className="text-2xl font-bold">{dataset.name}</h1>
          <p className="text-sm text-gray-500">{dataset.original_filename} · {dataset.file_type.toUpperCase()} · {dataset.file_size} KB</p>
        </div>
        <button className="btn-secondary" onClick={() => navigate(`/datasets/${dataset.id}/clean`)}>
          <Sparkles className="w-4 h-4" /> Clean Data
        </button>
        <button className="btn-primary" onClick={() => setShowAnalysis(true)}>
          <BarChart3 className="w-4 h-4" /> Run Analysis
        </button>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 border-b border-gray-200 dark:border-gray-800">
        {[{ id: 'info', icon: Info, label: 'Info' }, { id: 'preview', icon: Table, label: 'Data Preview' }].map(t => (
          <button key={t.id} onClick={() => setTab(t.id)}
            className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${tab === t.id ? 'border-primary-600 text-primary-600' : 'border-transparent text-gray-500 hover:text-gray-700'}`}>
            <t.icon className="w-4 h-4" /> {t.label}
          </button>
        ))}
      </div>

      {tab === 'info' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="card p-6">
            <h3 className="font-semibold mb-4">Dataset Info</h3>
            <dl className="space-y-3">
              {[
                ['Name', dataset.name], ['File', dataset.original_filename],
                ['Type', dataset.file_type.toUpperCase()], ['Size', `${dataset.file_size} KB`],
                ['Rows', dataset.rows?.toLocaleString()], ['Columns', dataset.columns],
                ['Status', <StatusBadge key="s" status={dataset.status} />],
                ['Description', dataset.description || '—'], ['Tags', dataset.tags || '—'],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between text-sm">
                  <dt className="text-gray-500">{k}</dt>
                  <dd className="font-medium text-right">{v}</dd>
                </div>
              ))}
            </dl>
          </div>
          <div className="card p-6">
            <h3 className="font-semibold mb-4">Column Information</h3>
            <div className="space-y-2 max-h-80 overflow-y-auto">
              {(dataset.column_info || []).map(col => (
                <div key={col.name} className="flex items-center justify-between p-2 bg-gray-50 dark:bg-gray-800 rounded-lg text-sm">
                  <div>
                    <span className="font-medium">{col.name}</span>
                    <span className="text-xs text-gray-500 ml-2">{col.dtype}</span>
                  </div>
                  <div className="text-xs text-gray-500 text-right">
                    {col.missing > 0 && <span className="text-red-500">{col.missing} missing · </span>}
                    {col.unique} unique
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === 'preview' && preview && (
        <div className="card overflow-hidden">
          <div className="p-4 border-b border-gray-200 dark:border-gray-800 flex items-center justify-between">
            <p className="text-sm font-medium">Showing {preview.data.length} of {preview.total_rows?.toLocaleString()} rows</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-gray-50 dark:bg-gray-800">
                <tr>{preview.columns.map(c => <th key={c} className="px-3 py-2 text-left font-semibold text-gray-600 dark:text-gray-400 whitespace-nowrap">{c}</th>)}</tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                {preview.data.map((row, i) => (
                  <tr key={i} className="hover:bg-gray-50 dark:hover:bg-gray-800/50">
                    {preview.columns.map(c => <td key={c} className="px-3 py-2 whitespace-nowrap max-w-32 truncate">{row[c]}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {showAnalysis && (
        <AnalysisLaunchModal dataset={dataset} onClose={() => setShowAnalysis(false)}
          onSuccess={(id) => { setShowAnalysis(false); navigate(`/analyses/${id}`) }} />
      )}
    </div>
  )
}
