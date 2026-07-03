import { useEffect } from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { Toaster } from 'react-hot-toast'
import { useAuthStore, useThemeStore } from './store'
import Layout from './components/layout/Layout'
import Login from './pages/auth/Login'
import Register from './pages/auth/Register'
import { ForgotPassword, ResetPassword, VerifyEmail } from './pages/auth/AuthPages'
import Dashboard from './pages/dashboard/Dashboard'
import Datasets from './pages/datasets/Datasets'
import DatasetDetail from './pages/datasets/DatasetDetail'
import DataCleaning from './pages/cleaning/DataCleaning'
import Analyses from './pages/analyses/Analyses'
import AnalysisDetail from './pages/analyses/AnalysisDetail'
import Reports from './pages/reports/Reports'
import Profile from './pages/profile/Profile'
import Admin from './pages/admin/Admin'

function ProtectedRoute({ children, adminOnly = false }) {
  const { accessToken, user } = useAuthStore()
  if (!accessToken) return <Navigate to="/login" replace />
  if (adminOnly && user?.role !== 'admin') return <Navigate to="/dashboard" replace />
  return <Layout>{children}</Layout>
}

function PublicRoute({ children }) {
  const { accessToken } = useAuthStore()
  if (accessToken) return <Navigate to="/dashboard" replace />
  return children
}

export default function App() {
  const { init } = useThemeStore()

  useEffect(() => { init() }, [init])

  return (
    <BrowserRouter>
      <Toaster position="top-right" toastOptions={{
        className: 'dark:bg-gray-800 dark:text-white',
        duration: 4000,
        style: { borderRadius: '10px', fontSize: '14px' }
      }} />
      <Routes>
        {/* Public routes */}
        <Route path="/login" element={<PublicRoute><Login /></PublicRoute>} />
        <Route path="/register" element={<PublicRoute><Register /></PublicRoute>} />
        <Route path="/forgot-password" element={<PublicRoute><ForgotPassword /></PublicRoute>} />
        <Route path="/reset-password" element={<ResetPassword />} />
        <Route path="/verify-email" element={<VerifyEmail />} />

        {/* Protected routes */}
        <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
        <Route path="/datasets" element={<ProtectedRoute><Datasets /></ProtectedRoute>} />
        <Route path="/datasets/:id" element={<ProtectedRoute><DatasetDetail /></ProtectedRoute>} />
        <Route path="/datasets/:id/clean" element={<ProtectedRoute><DataCleaning /></ProtectedRoute>} />
        <Route path="/analyses" element={<ProtectedRoute><Analyses /></ProtectedRoute>} />
        <Route path="/analyses/:id" element={<ProtectedRoute><AnalysisDetail /></ProtectedRoute>} />
        <Route path="/reports" element={<ProtectedRoute><Reports /></ProtectedRoute>} />
        <Route path="/profile" element={<ProtectedRoute><Profile /></ProtectedRoute>} />
        <Route path="/admin" element={<ProtectedRoute adminOnly><Admin /></ProtectedRoute>} />

        {/* Redirects */}
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </BrowserRouter>
  )
}
