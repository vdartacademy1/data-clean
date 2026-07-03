import axios from 'axios'
import { useAuthStore } from '../store'

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:8000/api/v1',
  timeout: 60000,
})

api.interceptors.request.use((config) => {
  const token = useAuthStore.getState().accessToken
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

api.interceptors.response.use(
  (res) => res,
  async (error) => {
    const original = error.config
    if (error.response?.status === 401 && !original._retry) {
      original._retry = true
      const { refreshToken, setAuth, logout } = useAuthStore.getState()
      if (refreshToken) {
        try {
          const { data } = await axios.post(
            `${import.meta.env.VITE_API_URL || 'http://localhost:8000/api/v1'}/auth/refresh`,
            { refresh_token: refreshToken }
          )
          setAuth(useAuthStore.getState().user, data.access_token, data.refresh_token)
          original.headers.Authorization = `Bearer ${data.access_token}`
          return api(original)
        } catch {
          logout()
        }
      } else {
        logout()
      }
    }
    return Promise.reject(error)
  }
)

export default api

// Auth
export const authApi = {
  register: (d) => api.post('/auth/register', d),
  login: (d) => api.post('/auth/login', d),
  refresh: (d) => api.post('/auth/refresh', d),
  verifyEmail: (d) => api.post('/auth/verify-email', d),
  forgotPassword: (d) => api.post('/auth/forgot-password', d),
  resetPassword: (d) => api.post('/auth/reset-password', d),
  changePassword: (d) => api.post('/auth/change-password', d),
  resendVerification: () => api.post('/auth/resend-verification'),
}

// Users
export const usersApi = {
  getMe: () => api.get('/users/me'),
  updateMe: (d) => api.put('/users/me', d),
  uploadAvatar: (f) => { const fd = new FormData(); fd.append('file', f); return api.post('/users/me/avatar', fd) },
  getStats: () => api.get('/users/me/stats'),
  listUsers: (p) => api.get('/users', { params: p }),
  getUser: (id) => api.get(`/users/${id}`),
  updateUser: (id, d) => api.put(`/users/${id}`, d),
  deleteUser: (id) => api.delete(`/users/${id}`),
}

// Datasets
export const datasetsApi = {
  upload: (fd) => api.post('/datasets/upload', fd, { headers: { 'Content-Type': 'multipart/form-data' } }),
  list: (p) => api.get('/datasets', { params: p }),
  get: (id) => api.get(`/datasets/${id}`),
  preview: (id, rows) => api.get(`/datasets/${id}/preview`, { params: { rows } }),
  update: (id, d) => api.put(`/datasets/${id}`, d),
  delete: (id) => api.delete(`/datasets/${id}`),
}

// Analyses
export const analysesApi = {
  create: (d) => api.post('/analyses', d),
  list: (p) => api.get('/analyses', { params: p }),
  get: (id) => api.get(`/analyses/${id}`),
  delete: (id) => api.delete(`/analyses/${id}`),
}

// Reports
export const reportsApi = {
  generate: (analysisId, type) => api.post(`/reports/${analysisId}/generate`, null, { params: { report_type: type } }),
  list: (p) => api.get('/reports', { params: p }),
  download: (id) => api.get(`/reports/${id}/download`, { responseType: 'blob' }),
  delete: (id) => api.delete(`/reports/${id}`),
}

// Admin
export const adminApi = {
  getStats: () => api.get('/admin/stats'),
  getRecentActivity: () => api.get('/admin/recent-activity'),
}

// Cleaning
export const cleaningApi = {
  scan:        (id)           => api.get(`/cleaning/${id}/scan`),
  session:     (id)           => api.post(`/cleaning/${id}/session`),
  resetSession:(id)           => api.delete(`/cleaning/${id}/session`),
  apply:       (id, body)     => api.post(`/cleaning/${id}/apply`, body),
  undo:        (id, sid)      => api.post(`/cleaning/${id}/undo`, null, { params: { session_id: sid } }),
  redo:        (id, sid)      => api.post(`/cleaning/${id}/redo`, null, { params: { session_id: sid } }),
  preview:     (id, params)   => api.get(`/cleaning/${id}/preview`, { params }),
  history:     (id, sid)      => api.get(`/cleaning/${id}/history`, { params: { session_id: sid } }),
  comparison:  (id, sid)      => api.get(`/cleaning/${id}/comparison`, { params: { session_id: sid } }),
  export:      (id, sid, fmt) => api.get(`/cleaning/${id}/export`, { params: { session_id: sid, fmt }, responseType: 'blob' }),
}
