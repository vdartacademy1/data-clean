import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { usersApi, analysesApi, datasetsApi } from '../../api'
import { useAuthStore } from '../../store'
import { Database, BarChart3, FileText, Plus, ArrowRight } from 'lucide-react'
import { StatCard, StatusBadge, Spinner } from '../../components/ui'
import { format } from 'date-fns'

export default function Dashboard() {
  const { user } = useAuthStore()
  const [stats, setStats] = useState(null)
  const [recentAnalyses, setRecentAnalyses] = useState([])
  const [recentDatasets, setRecentDatasets] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    Promise.all([
      usersApi.getStats(),
      analysesApi.list({ limit: 5 }),
      datasetsApi.list({ limit: 5 })
    ]).then(([s, a, d]) => {
      setStats(s.data)
      setRecentAnalyses(a.data)
      setRecentDatasets(d.data)
    }).finally(() => setLoading(false))
  }, [])

  if (loading) return <div className="flex justify-center py-20"><Spinner size="lg" /></div>

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Welcome back, {user?.name?.split(' ')[0]}! 👋</h1>
          <p className="text-gray-500 dark:text-gray-400 text-sm mt-1">Here's what's happening with your data</p>
        </div>
        <Link to="/datasets" className="btn-primary">
          <Plus className="w-4 h-4" /> New Dataset
        </Link>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard title="Total Datasets" value={stats?.total_datasets ?? 0} icon={Database} color="primary" />
        <StatCard title="Total Analyses" value={stats?.total_analyses ?? 0} icon={BarChart3} color="blue" />
        <StatCard title="Reports Generated" value={stats?.total_reports ?? 0} icon={FileText} color="green" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Analyses */}
        <div className="card p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold">Recent Analyses</h2>
            <Link to="/analyses" className="text-sm text-primary-600 hover:underline flex items-center gap-1">
              View all <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
          {recentAnalyses.length === 0 ? (
            <p className="text-sm text-gray-500 py-4 text-center">No analyses yet. <Link to="/analyses" className="text-primary-600">Create one</Link></p>
          ) : (
            <div className="space-y-3">
              {recentAnalyses.map(a => (
                <Link key={a.id} to={`/analyses/${a.id}`} className="flex items-center justify-between p-3 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors">
                  <div>
                    <p className="text-sm font-medium">{a.name}</p>
                    <p className="text-xs text-gray-500">{a.analysis_type} · {format(new Date(a.created_at), 'MMM d, yyyy')}</p>
                  </div>
                  <StatusBadge status={a.status} />
                </Link>
              ))}
            </div>
          )}
        </div>

        {/* Recent Datasets */}
        <div className="card p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold">Recent Datasets</h2>
            <Link to="/datasets" className="text-sm text-primary-600 hover:underline flex items-center gap-1">
              View all <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
          {recentDatasets.length === 0 ? (
            <p className="text-sm text-gray-500 py-4 text-center">No datasets yet. <Link to="/datasets" className="text-primary-600">Upload one</Link></p>
          ) : (
            <div className="space-y-3">
              {recentDatasets.map(d => (
                <Link key={d.id} to={`/datasets/${d.id}`} className="flex items-center justify-between p-3 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors">
                  <div>
                    <p className="text-sm font-medium">{d.name}</p>
                    <p className="text-xs text-gray-500">{d.rows?.toLocaleString()} rows · {d.columns} cols · {d.file_type.toUpperCase()}</p>
                  </div>
                  <span className="badge-primary">{d.file_type}</span>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Quick Actions */}
      <div className="card p-6">
        <h2 className="font-semibold mb-4">Quick Actions</h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { to: '/datasets', icon: Database, label: 'Upload Dataset', color: 'bg-primary-50 dark:bg-primary-900/20 text-primary-600' },
            { to: '/analyses', icon: BarChart3, label: 'Run Analysis', color: 'bg-blue-50 dark:bg-blue-900/20 text-blue-600' },
            { to: '/reports', icon: FileText, label: 'View Reports', color: 'bg-green-50 dark:bg-green-900/20 text-green-600' },
            { to: '/profile', icon: Database, label: 'Edit Profile', color: 'bg-purple-50 dark:bg-purple-900/20 text-purple-600' },
          ].map(({ to, icon: Icon, label, color }) => (
            <Link key={to} to={to} className={`flex flex-col items-center gap-2 p-4 rounded-xl ${color} hover:opacity-80 transition-opacity`}>
              <Icon className="w-6 h-6" />
              <span className="text-xs font-medium text-center">{label}</span>
            </Link>
          ))}
        </div>
      </div>
    </div>
  )
}
