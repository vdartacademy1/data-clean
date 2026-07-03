import { useState, useEffect } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { authApi } from '../../api'
import toast from 'react-hot-toast'
import { Brain, CheckCircle } from 'lucide-react'
import { Spinner } from '../../components/ui'

export function ForgotPassword() {
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(false)
  const [sent, setSent] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setLoading(true)
    try {
      await authApi.forgotPassword({ email })
      setSent(true)
    } catch {
      toast.error('Something went wrong')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-primary-50 to-indigo-100 dark:from-gray-950 dark:to-gray-900 p-4">
      <div className="card w-full max-w-md p-8">
        <div className="flex items-center gap-3 mb-8">
          <div className="w-10 h-10 bg-primary-600 rounded-xl flex items-center justify-center">
            <Brain className="w-6 h-6 text-white" />
          </div>
          <h1 className="text-xl font-bold">Forgot Password</h1>
        </div>
        {sent ? (
          <div className="text-center py-4">
            <CheckCircle className="w-12 h-12 text-green-500 mx-auto mb-4" />
            <p className="text-gray-600 dark:text-gray-400 mb-4">If that email exists, we've sent a reset link.</p>
            <Link to="/login" className="btn-primary">Back to Login</Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <p className="text-sm text-gray-500">Enter your email and we'll send you a reset link.</p>
            <div>
              <label className="label">Email</label>
              <input className="input" type="email" value={email} onChange={e => setEmail(e.target.value)} required />
            </div>
            <button type="submit" className="btn-primary w-full" disabled={loading}>
              {loading ? <Spinner size="sm" /> : 'Send Reset Link'}
            </button>
            <Link to="/login" className="block text-center text-sm text-primary-600 hover:underline">Back to Login</Link>
          </form>
        )}
      </div>
    </div>
  )
}

export function ResetPassword() {
  const [params] = useSearchParams()
  const [form, setForm] = useState({ new_password: '' })
  const [loading, setLoading] = useState(false)
  const navigate = useNavigate()
  const token = params.get('token')

  const handleSubmit = async (e) => {
    e.preventDefault()
    setLoading(true)
    try {
      await authApi.resetPassword({ token, new_password: form.new_password })
      toast.success('Password reset successfully!')
      navigate('/login')
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Reset failed')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-primary-50 to-indigo-100 dark:from-gray-950 dark:to-gray-900 p-4">
      <div className="card w-full max-w-md p-8">
        <h1 className="text-xl font-bold mb-6">Reset Password</h1>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="label">New Password</label>
            <input className="input" type="password" placeholder="Min 8 chars, 1 uppercase, 1 number"
              value={form.new_password} onChange={e => setForm({ new_password: e.target.value })} required />
          </div>
          <button type="submit" className="btn-primary w-full" disabled={loading}>
            {loading ? <Spinner size="sm" /> : 'Reset Password'}
          </button>
        </form>
      </div>
    </div>
  )
}

export function VerifyEmail() {
  const [params] = useSearchParams()
  const [status, setStatus] = useState('verifying')
  const navigate = useNavigate()
  const token = params.get('token')

  useEffect(() => {
    if (!token) { setStatus('error'); return }
    authApi.verifyEmail({ token })
      .then(() => setStatus('success'))
      .catch(() => setStatus('error'))
  }, [token])

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-primary-50 to-indigo-100 dark:from-gray-950 dark:to-gray-900 p-4">
      <div className="card w-full max-w-md p-8 text-center">
        {status === 'verifying' && <><Spinner size="lg" className="mx-auto mb-4" /><p>Verifying your email...</p></>}
        {status === 'success' && (
          <>
            <CheckCircle className="w-12 h-12 text-green-500 mx-auto mb-4" />
            <h2 className="text-xl font-bold mb-2">Email Verified!</h2>
            <p className="text-gray-500 mb-6">Your account is now active.</p>
            <button className="btn-primary" onClick={() => navigate('/login')}>Go to Login</button>
          </>
        )}
        {status === 'error' && (
          <>
            <p className="text-red-500 mb-4">Invalid or expired verification link.</p>
            <Link to="/login" className="btn-primary">Back to Login</Link>
          </>
        )}
      </div>
    </div>
  )
}
