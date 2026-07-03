import { useState, useEffect, useCallback } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useDropzone } from 'react-dropzone'
import { datasetsApi } from '../../api'
import toast from 'react-hot-toast'
import { Database, Upload, Trash2, Eye, Plus, FileText } from 'lucide-react'
import { Spinner, EmptyState, SearchInput, ConfirmModal, StatusBadge } from '../../components/ui'
import { format } from 'date-fns'

function UploadModal({ onClose, onSuccess }) {
  const [form, setForm] = useState({ name: '', description: '', tags: '' })
  const [file, setFile] = useState(null)
  const [loading, setLoading] = useState(false)

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    accept: { 'text/csv': ['.csv'], 'application/json': ['.json'], 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx'], 'application/vnd.ms-excel': ['.xls'] },
    maxFiles: 1,
    onDrop: (files) => {
      setFile(files[0])
      if (!form.name) setForm(p => ({ ...p, name: files[0].name.replace(/\.[^.]+$/, '') }))
    }
  })

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!file) return toast.error('Please select a file')
    setLoading(true)
    try {
      const fd = new FormData()
      fd.append('file', file)
      fd.append('name', form.name)
      if (form.description) fd.append('description', form.description)
      if (form.tags) fd.append('tags', form.tags)
      await datasetsApi.upload(fd)
      toast.success('Dataset uploaded successfully!')
      onSuccess()
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Upload failed')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />
      <div className="relative card w-full max-w-lg p-6">
        <h2 className="text-lg font-semibold mb-4">Upload Dataset</h2>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div {...getRootProps()} className={`border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-colors ${isDragActive ? 'border-primary-500 bg-primary-50 dark:bg-primary-900/20' : 'border-gray-300 dark:border-gray-700 hover:border-primary-400'}`}>
            <input {...getInputProps()} />
            <Upload className="w-8 h-8 text-gray-400 mx-auto mb-2" />
            {file ? (
              <p className="text-sm font-medium text-primary-600">{file.name} ({(file.size / 1024).toFixed(1)} KB)</p>
            ) : (
              <>
                <p className="text-sm font-medium">Drop file here or click to browse</p>
                <p className="text-xs text-gray-500 mt-1">CSV, Excel, JSON — max 50MB</p>
              </>
            )}
          </div>
          <div>
            <label className="label">Dataset Name *</label>
            <input className="input" value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))} required />
          </div>
          <div>
            <label className="label">Description</label>
            <textarea className="input resize-none" rows={2} value={form.description} onChange={e => setForm(p => ({ ...p, description: e.target.value }))} />
          </div>
          <div>
            <label className="label">Tags (comma-separated)</label>
            <input className="input" placeholder="sales, 2024, quarterly" value={form.tags} onChange={e => setForm(p => ({ ...p, tags: e.target.value }))} />
          </div>
          <div className="flex gap-3 justify-end">
            <button type="button" className="btn-secondary" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn-primary" disabled={loading}>
              {loading ? <Spinner size="sm" /> : 'Upload'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

export default function Datasets() {
  const [datasets, setDatasets] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [fileType, setFileType] = useState('')
  const [showUpload, setShowUpload] = useState(false)
  const [deleteId, setDeleteId] = useState(null)
  const [deleting, setDeleting] = useState(false)
  const navigate = useNavigate()

  const fetchDatasets = useCallback(async () => {
    setLoading(true)
    try {
      const { data } = await datasetsApi.list({ search: search || undefined, file_type: fileType || undefined })
      setDatasets(data)
    } finally {
      setLoading(false)
    }
  }, [search, fileType])

  useEffect(() => { fetchDatasets() }, [fetchDatasets])

  const handleDelete = async () => {
    setDeleting(true)
    try {
      await datasetsApi.delete(deleteId)
      toast.success('Dataset deleted')
      setDeleteId(null)
      fetchDatasets()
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
          <h1 className="text-2xl font-bold">Datasets</h1>
          <p className="text-sm text-gray-500 mt-1">Manage and analyze your data files</p>
        </div>
        <button className="btn-primary" onClick={() => setShowUpload(true)}>
          <Plus className="w-4 h-4" /> Upload Dataset
        </button>
      </div>

      <div className="flex gap-3 flex-wrap">
        <div className="flex-1 min-w-48">
          <SearchInput value={search} onChange={setSearch} placeholder="Search datasets..." />
        </div>
        <select className="input w-auto" value={fileType} onChange={e => setFileType(e.target.value)}>
          <option value="">All Types</option>
          <option value="csv">CSV</option>
          <option value="xlsx">Excel</option>
          <option value="json">JSON</option>
        </select>
      </div>

      {loading ? (
        <div className="flex justify-center py-20"><Spinner size="lg" /></div>
      ) : datasets.length === 0 ? (
        <EmptyState icon={Database} title="No datasets found"
          description="Upload your first dataset to start analyzing data with AI"
          action={<button className="btn-primary" onClick={() => setShowUpload(true)}><Plus className="w-4 h-4" /> Upload Dataset</button>} />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {datasets.map(ds => (
            <div key={ds.id} className="card p-5 hover:shadow-md transition-shadow">
              <div className="flex items-start justify-between mb-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-primary-50 dark:bg-primary-900/20 rounded-lg flex items-center justify-center">
                    <FileText className="w-5 h-5 text-primary-600" />
                  </div>
                  <div>
                    <p className="font-semibold text-sm truncate max-w-32">{ds.name}</p>
                    <p className="text-xs text-gray-500">{ds.file_type.toUpperCase()}</p>
                  </div>
                </div>
                <StatusBadge status={ds.status} />
              </div>
              <div className="grid grid-cols-3 gap-2 mb-4 text-center">
                <div className="bg-gray-50 dark:bg-gray-800 rounded-lg p-2">
                  <p className="text-xs font-bold">{ds.rows?.toLocaleString() ?? '—'}</p>
                  <p className="text-xs text-gray-500">Rows</p>
                </div>
                <div className="bg-gray-50 dark:bg-gray-800 rounded-lg p-2">
                  <p className="text-xs font-bold">{ds.columns ?? '—'}</p>
                  <p className="text-xs text-gray-500">Cols</p>
                </div>
                <div className="bg-gray-50 dark:bg-gray-800 rounded-lg p-2">
                  <p className="text-xs font-bold">{ds.file_size} KB</p>
                  <p className="text-xs text-gray-500">Size</p>
                </div>
              </div>
              {ds.tags && <p className="text-xs text-gray-500 mb-3 truncate">🏷 {ds.tags}</p>}
              <p className="text-xs text-gray-400 mb-4">{format(new Date(ds.created_at), 'MMM d, yyyy')}</p>
              <div className="flex gap-2">
                <button className="btn-secondary flex-1 text-xs py-1.5" onClick={() => navigate(`/datasets/${ds.id}`)}>
                  <Eye className="w-3.5 h-3.5" /> View
                </button>
                <button className="btn-danger text-xs py-1.5 px-3" onClick={() => setDeleteId(ds.id)}>
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {showUpload && <UploadModal onClose={() => setShowUpload(false)} onSuccess={() => { setShowUpload(false); fetchDatasets() }} />}
      <ConfirmModal isOpen={!!deleteId} onClose={() => setDeleteId(null)} onConfirm={handleDelete}
        title="Delete Dataset" message="This will permanently delete the dataset and all associated analyses." loading={deleting} />
    </div>
  )
}
