export const cleaningApi = {
  scan:       (id)           => api.get(`/cleaning/${id}/scan`),
  session:    (id)           => api.post(`/cleaning/${id}/session`),
  resetSession:(id)          => api.delete(`/cleaning/${id}/session`),
  apply:      (id, body)     => api.post(`/cleaning/${id}/apply`, body),
  undo:       (id, sid)      => api.post(`/cleaning/${id}/undo`, null, { params: { session_id: sid } }),
  redo:       (id, sid)      => api.post(`/cleaning/${id}/redo`, null, { params: { session_id: sid } }),
  preview:    (id, params)   => api.get(`/cleaning/${id}/preview`, { params }),
  history:    (id, sid)      => api.get(`/cleaning/${id}/history`, { params: { session_id: sid } }),
  comparison: (id, sid)      => api.get(`/cleaning/${id}/comparison`, { params: { session_id: sid } }),
  export:     (id, sid, fmt) => api.get(`/cleaning/${id}/export`, { params: { session_id: sid, fmt }, responseType: 'blob' }),
}
