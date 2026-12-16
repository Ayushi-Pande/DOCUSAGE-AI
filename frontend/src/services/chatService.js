import api from './api.js'

export const askQuestion = (question, documentIds = []) => api.post('/api/chat/ask', { question, document_ids: documentIds })