import axios from 'axios'
import { clearAccessToken, getAccessToken, setAccessToken } from './authToken.js'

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
  const accessToken = getAccessToken()
  if (accessToken) config.headers.Authorization = `Bearer ${accessToken}`
  return config
})

let refreshRequest
const authEndpointsWithoutRefresh = /\/api\/auth\/(?:register|login|google|verify-email|send-phone-otp|verify-phone|resend-otp|forgot-password|reset-password|refresh|logout)$/

async function refreshAccessToken() {
  const { data, headers } = await api.post('/api/auth/refresh', null, {
    baseURL: apiBaseUrl,
    withCredentials: true,
    timeout: 10000,
  })
  if (!/^application\/(?:[a-z0-9.+-]+\+)?json(?:\s*;|$)/i.test(headers?.['content-type'] || '') || typeof data?.access_token !== 'string') {
    throw new Error('The refresh endpoint must return a JSON access_token and set a secure refresh cookie.')
  }
  setAccessToken(data.access_token)
  return data.access_token
}

api.interceptors.response.use(undefined, async (error) => {
  const request = error.config
  if (error.response?.status !== 401 || !request || request._authRetry || authEndpointsWithoutRefresh.test(request.url || '')) {
    return Promise.reject(error)
  }
  request._authRetry = true
  try {
    refreshRequest ||= refreshAccessToken()
    const accessToken = await refreshRequest
    request.headers.Authorization = `Bearer ${accessToken}`
    return api.request(request)
  } catch {
    clearAccessToken()
    if (typeof window !== 'undefined') window.dispatchEvent(new Event('docusage:auth-expired'))
    return Promise.reject(error)
  } finally {
    refreshRequest = null
  }
})

export function getApiError(error) {
  if (error.code === 'ERR_INVALID_API_RESPONSE') return error.message
  if (!isApiConfigured()) return 'Authentication is not configured. Set VITE_API_URL to connect the DOCUSAGE AI API.'
  return error.response?.data?.detail || error.response?.data?.message || 'Could not reach the DOCUSAGE AI API. Check the connection and try again.'
}

export default api

export const checkApiConnection = (baseURL) => api.get('/openapi.json', {
  baseURL,
  timeout: 8000,
})