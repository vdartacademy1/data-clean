import { useState, useEffect } from 'react'
import { reportsApi } from '../../api'
import toast from 'react-hot-toast'
import { FileText, Download, Trash2 } from 'lucide-react'
import { Spinner, EmptyState, ConfirmModal } from '../../components/ui'
import { format } from 'date-fns'

const TYPE_ICONS = { pdf: '📄', excel: '📊', csv: '📋' }

export default function Reports() {
  const [reports, setReports] = useState([])
  const [loading, setLoading] = useState(true)
  const [deleteId, setDeleteId] = useState(null)
  const [deleting, setDeleting] = useState(false)
  const [downloading, setDownloading] = useState(null)

  const fetchReports = async () => {
    setLoading(true)
    try {
      const { data } = await reportsApi.list()
      setReports(data)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { fetchReports() }, [])

  const handleDownload = async (report) => {
    setDownloading(report.id)
    try {
      const { data: blob } = await reportsApi.download(report.id)
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `${report.name}.${report.report_type === 'excel' ? 'xlsx' : report.report_type}`
      a.click()
      URL.revokeObjectURL(url)
    } catch {
      toast.error('Download failed')
    } finally {
      setDownloading(null)
    }
  }

  const handleDelete = async () => {
    setDeleting(true)
    try {
      await reportsApi.delete(deleteId)
      toast.success('Report deleted')
      setDeleteId(null)
      fetchReports()
    } catch {
      toast.error('Delete failed')
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Reports</h1>
        <p className="text-sm text-gray-500 mt-1">Download your generated analysis reports</p>
      </div>

      {loading ? (
        <div className="flex justify-center py-20"><Spinner size="lg" /></div>
      ) : reports.length === 0 ? (
        <EmptyState icon={FileText} title="No reports yet"
          description="Complete an analysis and generate a PDF, Excel, or CSV report" />
      ) : (
        <div className="card overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700">
              <tr>
                {['Report', 'Type', 'Size', 'Created', 'Actions'].map(h => (
                  <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
              {reports.map(r => (
                <tr key={r.id} className="hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <span className="text-lg">{TYPE_ICONS[r.report_type] || '📄'}</span>
                      <span className="font-medium">{r.name}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <span className="badge-primary uppercase">{r.report_type}</span>
                  </td>
                  <td className="px-4 py-3 text-gray-500">{r.file_size ? `${r.file_size} KB` : '—'}</td>
                  <td className="px-4 py-3 text-gray-500">{format(new Date(r.created_at), 'MMM d, yyyy HH:mm')}</td>
                  <td className="px-4 py-3">
                    <div className="flex gap-2">
                      <button className="btn-primary text-xs py-1 px-2" onClick={() => handleDownload(r)} disabled={downloading === r.id}>
                        {downloading === r.id ? <Spinner size="sm" /> : <><Download className="w-3.5 h-3.5" /> Download</>}
                      </button>
                      <button className="btn-danger text-xs py-1 px-2" onClick={() => setDeleteId(r.id)}>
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
        title="Delete Report" message="This will permanently delete the report file." loading={deleting} />
    </div>
  )
}
