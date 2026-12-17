import axios from 'axios'
import { getWorkspaceSession } from './workspaceSession.js'

export const apiBaseUrl = (import.meta.env.VITE_API_URL || '').trim()
export const isApiConfigured = () => Boolean(apiBaseUrl)

const api = axios.create({
  baseURL: apiBaseUrl,
  timeout: 20000,
})

api.interceptors.response.use((response) => {
  if (response.status === 204) return response
  const contentType = response.headers?.['content-type'] || ''
  if (!/^application\/(?:[a-z0-9.+-]+\+)?json(?:\s*;|$)/i.test(contentType)) {
    const error = new Error('The server returned a non-JSON response. Check VITE_API_URL and the API route.')
    error.code = 'ERR_INVALID_API_RESPONSE'
    return Promise.reject(error)
  }
  return response
})

api.interceptors.request.use((config) => {
  if (config.skipWorkspaceCredentials) {
    delete config.skipWorkspaceCredentials
    return config
  }
  const session = getWorkspaceSession()
  if (session) {
    config.headers['X-Workspace-ID'] = session.workspaceId
    config.headers['X-Workspace-Key'] = session.workspaceKey
  }
  return config
})

export function getApiError(error) {
  if (error.code === 'ERR_INVALID_API_RESPONSE') return error.message
  if (!isApiConfigured()) return 'The DOCUSAGE AI API is not configured. Set VITE_API_URL to connect the workspace.'
  return error.response?.data?.detail || error.response?.data?.message || 'Could not reach the DOCUSAGE AI API. Check the connection and try again.'
}

export default api

export const checkApiConnection = (baseURL) => api.get('/openapi.json', {
  baseURL,
  timeout: 8000,
  skipWorkspaceCredentials: true,
})