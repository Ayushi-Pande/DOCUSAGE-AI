import api from './api.js'

export const uploadDocument = (file, onUploadProgress) => {
  const body = new FormData()
  body.append('file', file)
  return api.post('/api/documents/upload', body, { onUploadProgress })
}

export const getDocuments = () => api.get('/api/documents')
export const getDocumentStatus = (id) => api.get(`/api/documents/${encodeURIComponent(id)}/status`)
export const getDocumentSummary = (id) => api.get(`/api/documents/${encodeURIComponent(id)}/summary`)