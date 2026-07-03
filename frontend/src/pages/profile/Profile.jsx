import { useState, useEffect } from 'react'
import { usersApi, authApi } from '../../api'
import { useAuthStore } from '../../store'
import toast from 'react-hot-toast'
import { User, Lock, Mail, CheckCircle } from 'lucide-react'
import { Spinner } from '../../components/ui'

export default function Profile() {
  const { user, setUser } = useAuthStore()
  const [tab, setTab] = useState('profile')
  const [profile, setProfile] = useState({ name: '', bio: '' })
  const [passwords, setPasswords] = useState({ current_password: '', new_password: '' })
  const [saving, setSaving] = useState(false)
  const [avatarLoading, setAvatarLoading] = useState(false)

  useEffect(() => {
    if (user) setProfile({ name: user.name || '', bio: user.bio || '' })
  }, [user])

  const handleProfileSave = async (e) => {
    e.preventDefault()
    setSaving(true)
    try {
      const { data } = await usersApi.updateMe(profile)
      setUser(data)
      toast.success('Profile updated!')
    } catch {
      toast.error('Update failed')
    } finally {
      setSaving(false)
    }
  }

  const handlePasswordChange = async (e) => {
    e.preventDefault()
    if (passwords.new_password.length < 8) return toast.error('Password must be at least 8 characters')
    setSaving(true)
    try {
      await authApi.changePassword(passwords)
      toast.success('Password changed!')
      setPasswords({ current_password: '', new_password: '' })
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Password change failed')
    } finally {
      setSaving(false)
    }
  }

  const handleAvatarChange = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    setAvatarLoading(true)
    try {
      const { data } = await usersApi.uploadAvatar(file)
      setUser(data)
      toast.success('Avatar updated!')
    } catch {
      toast.error('Avatar upload failed')
    } finally {
      setAvatarLoading(false)
    }
  }

  const handleResendVerification = async () => {
    try {
      await authApi.resendVerification()
      toast.success('Verification email sent!')
    } catch {
      toast.error('Failed to send email')
    }
  }

  const tabs = [
    { id: 'profile', icon: User, label: 'Profile' },
    { id: 'security', icon: Lock, label: 'Security' },
  ]

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-2xl font-bold">Profile Settings</h1>
        <p className="text-sm text-gray-500 mt-1">Manage your account information</p>
      </div>

      <div className="flex gap-1 border-b border-gray-200 dark:border-gray-800">
        {tabs.map(t => (
          <button key={t.id} onClick={() => setTab(t.id)}
            className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${tab === t.id ? 'border-primary-600 text-primary-600' : 'border-transparent text-gray-500 hover:text-gray-700'}`}>
            <t.icon className="w-4 h-4" /> {t.label}
          </button>
        ))}
      </div>

      {tab === 'profile' && (
        <div className="card p-6 space-y-6">
          {/* Avatar */}
          <div className="flex items-center gap-4">
            <div className="relative">
              {user?.avatar ? (
                <img src={`http://localhost:8000${user.avatar}`} alt="Avatar" className="w-16 h-16 rounded-full object-cover" />
              ) : (
                <div className="w-16 h-16 rounded-full bg-primary-100 dark:bg-primary-900/30 flex items-center justify-center text-primary-600 text-2xl font-bold">
                  {user?.name?.[0]?.toUpperCase()}
                </div>
              )}
              {avatarLoading && <div className="absolute inset-0 flex items-center justify-center bg-black/30 rounded-full"><Spinner size="sm" /></div>}
            </div>
            <div>
              <label className="btn-secondary cursor-pointer text-sm">
                {avatarLoading ? 'Uploading...' : 'Change Avatar'}
                <input type="file" accept="image/*" className="hidden" onChange={handleAvatarChange} disabled={avatarLoading} />
              </label>
              <p className="text-xs text-gray-500 mt-1">JPG, PNG, GIF up to 5MB</p>
            </div>
          </div>

          {/* Email verification banner */}
          {!user?.is_verified && (
            <div className="flex items-center justify-between p-3 bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-lg">
              <div className="flex items-center gap-2 text-sm text-yellow-700 dark:text-yellow-400">
                <Mail className="w-4 h-4" />
                <span>Email not verified</span>
              </div>
              <button className="text-xs text-yellow-700 dark:text-yellow-400 underline" onClick={handleResendVerification}>
                Resend verification
              </button>
            </div>
          )}

          {user?.is_verified && (
            <div className="flex items-center gap-2 text-sm text-green-600">
              <CheckCircle className="w-4 h-4" /> Email verified
            </div>
          )}

          <form onSubmit={handleProfileSave} className="space-y-4">
            <div>
              <label className="label">Full Name</label>
              <input className="input" value={profile.name} onChange={e => setProfile(p => ({ ...p, name: e.target.value }))} required />
            </div>
            <div>
              <label className="label">Email</label>
              <input className="input opacity-60 cursor-not-allowed" value={user?.email || ''} disabled />
            </div>
            <div>
              <label className="label">Bio</label>
              <textarea className="input resize-none" rows={3} value={profile.bio} onChange={e => setProfile(p => ({ ...p, bio: e.target.value }))} placeholder="Tell us about yourself..." />
            </div>
            <div>
              <label className="label">Role</label>
              <input className="input opacity-60 cursor-not-allowed" value={user?.role || ''} disabled />
            </div>
            <button type="submit" className="btn-primary" disabled={saving}>
              {saving ? <Spinner size="sm" /> : 'Save Changes'}
            </button>
          </form>
        </div>
      )}

      {tab === 'security' && (
        <div className="card p-6">
          <h3 className="font-semibold mb-4">Change Password</h3>
          <form onSubmit={handlePasswordChange} className="space-y-4">
            <div>
              <label className="label">Current Password</label>
              <input className="input" type="password" value={passwords.current_password}
                onChange={e => setPasswords(p => ({ ...p, current_password: e.target.value }))} required />
            </div>
            <div>
              <label className="label">New Password</label>
              <input className="input" type="password" placeholder="Min 8 chars, 1 uppercase, 1 number"
                value={passwords.new_password} onChange={e => setPasswords(p => ({ ...p, new_password: e.target.value }))} required />
            </div>
            <button type="submit" className="btn-primary" disabled={saving}>
              {saving ? <Spinner size="sm" /> : 'Change Password'}
            </button>
          </form>
        </div>
      )}
    </div>
  )
}
