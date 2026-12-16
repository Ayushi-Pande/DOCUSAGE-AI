import api from './api.js'

export const searchDocuments = (query, mode = 'hybrid', documentIds = []) => api.post('/api/search', { query, mode, document_ids: documentIds })
export const compareDocuments = (documentIds) => api.post('/api/compare', { document_ids: documentIds })