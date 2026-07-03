import { useState, useEffect } from 'react'
import { adminApi, usersApi } from '../../api'
import toast from 'react-hot-toast'
import { Users, Database, BarChart3, FileText, Shield, CheckCircle, XCircle } from 'lucide-react'
import { Spinner, StatCard, SearchInput } from '../../components/ui'
import { format } from 'date-fns'

export default function Admin() {
  const [stats, setStats] = useState(null)
  const [activity, setActivity] = useState([])
  const [users, setUsers] = useState([])
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [tab, setTab] = useState('overview')

  useEffect(() => {
    Promise.all([adminApi.getStats(), adminApi.getRecentActivity()])
      .then(([s, a]) => { setStats(s.data); setActivity(a.data) })
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    if (tab === 'users') {
      usersApi.listUsers({ search: search || undefined }).then(r => setUsers(r.data))
    }
  }, [tab, search])

  const toggleUserStatus = async (user) => {
    try {
      await usersApi.updateUser(user.id, { is_active: !user.is_active })
      setUsers(prev => prev.map(u => u.id === user.id ? { ...u, is_active: !u.is_active } : u))
      toast.success(`User ${user.is_active ? 'deactivated' : 'activated'}`)
    } catch {
      toast.error('Update failed')
    }
  }

  const toggleRole = async (user) => {
    const newRole = user.role === 'admin' ? 'user' : 'admin'
    try {
      await usersApi.updateUser(user.id, { role: newRole })
      setUsers(prev => prev.map(u => u.id === user.id ? { ...u, role: newRole } : u))
      toast.success(`Role updated to ${newRole}`)
    } catch {
      toast.error('Update failed')
    }
  }

  if (loading) return <div className="flex justify-center py-20"><Spinner size="lg" /></div>

  const tabs = [
    { id: 'overview', label: 'Overview' },
    { id: 'users', label: 'Users' },
    { id: 'activity', label: 'Recent Activity' },
  ]

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Shield className="w-6 h-6 text-primary-600" />
        <div>
          <h1 className="text-2xl font-bold">Admin Panel</h1>
          <p className="text-sm text-gray-500">System management and monitoring</p>
        </div>
      </div>

      <div className="flex gap-1 border-b border-gray-200 dark:border-gray-800">
        {tabs.map(t => (
          <button key={t.id} onClick={() => setTab(t.id)}
            className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${tab === t.id ? 'border-primary-600 text-primary-600' : 'border-transparent text-gray-500 hover:text-gray-700'}`}>
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'overview' && stats && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <StatCard title="Total Users" value={stats.total_users} icon={Users} color="primary" />
            <StatCard title="Total Datasets" value={stats.total_datasets} icon={Database} color="blue" />
            <StatCard title="Total Analyses" value={stats.total_analyses} icon={BarChart3} color="green" />
            <StatCard title="Total Reports" value={stats.total_reports} icon={FileText} color="purple" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="card p-5 text-center">
              <p className="text-3xl font-bold text-green-600">{stats.active_users}</p>
              <p className="text-sm text-gray-500 mt-1">Active Users</p>
            </div>
            <div className="card p-5 text-center">
              <p className="text-3xl font-bold text-primary-600">{stats.completed_analyses}</p>
              <p className="text-sm text-gray-500 mt-1">Completed Analyses</p>
            </div>
            <div className="card p-5 text-center">
              <p className="text-3xl font-bold text-red-500">{stats.failed_analyses}</p>
              <p className="text-sm text-gray-500 mt-1">Failed Analyses</p>
            </div>
          </div>
        </div>
      )}

      {tab === 'users' && (
        <div className="space-y-4">
          <SearchInput value={search} onChange={setSearch} placeholder="Search users..." />
          <div className="card overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700">
                <tr>
                  {['User', 'Role', 'Status', 'Verified', 'Joined', 'Actions'].map(h => (
                    <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                {users.map(u => (
                  <tr key={u.id} className="hover:bg-gray-50 dark:hover:bg-gray-800/50">
                    <td className="px-4 py-3">
                      <div>
                        <p className="font-medium">{u.name}</p>
                        <p className="text-xs text-gray-500">{u.email}</p>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span className={u.role === 'admin' ? 'badge-warning' : 'badge-info'}>{u.role}</span>
                    </td>
                    <td className="px-4 py-3">
                      {u.is_active
                        ? <span className="badge-success">Active</span>
                        : <span className="badge-error">Inactive</span>}
                    </td>
                    <td className="px-4 py-3">
                      {u.is_verified
                        ? <CheckCircle className="w-4 h-4 text-green-500" />
                        : <XCircle className="w-4 h-4 text-red-400" />}
                    </td>
                    <td className="px-4 py-3 text-gray-500 text-xs">{format(new Date(u.created_at), 'MMM d, yyyy')}</td>
                    <td className="px-4 py-3">
                      <div className="flex gap-1">
                        <button className="btn-secondary text-xs py-1 px-2" onClick={() => toggleUserStatus(u)}>
                          {u.is_active ? 'Deactivate' : 'Activate'}
                        </button>
                        <button className="btn-secondary text-xs py-1 px-2" onClick={() => toggleRole(u)}>
                          {u.role === 'admin' ? '→ User' : '→ Admin'}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'activity' && (
        <div className="card overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700">
              <tr>
                {['Analysis', 'Type', 'Status', 'User ID', 'Created'].map(h => (
                  <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
              {activity.map(a => (
                <tr key={a.id} className="hover:bg-gray-50 dark:hover:bg-gray-800/50">
                  <td className="px-4 py-3 font-medium">{a.name}</td>
                  <td className="px-4 py-3"><span className="badge-primary">{a.type}</span></td>
                  <td className="px-4 py-3">
                    <span className={a.status === 'completed' ? 'badge-success' : a.status === 'failed' ? 'badge-error' : 'badge-warning'}>
                      {a.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-gray-500">#{a.owner_id}</td>
                  <td className="px-4 py-3 text-gray-500 text-xs">{format(new Date(a.created_at), 'MMM d, yyyy HH:mm')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
