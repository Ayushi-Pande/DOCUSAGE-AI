import axios from 'axios'

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '',
  timeout: 20000,
})

api.interceptors.response.use((response) => {
  const contentType = response.headers?.['content-type'] || ''
  if (!/^application\/(?:[a-z0-9.+-]+\+)?json(?:\s*;|$)/i.test(contentType)) {
    const error = new Error('The server returned a non-JSON response. Check VITE_API_URL and the API route.')
    error.code = 'ERR_INVALID_API_RESPONSE'
    return Promise.reject(error)
  }
  return response
})

export function getApiError(error) {
  if (error.code === 'ERR_INVALID_API_RESPONSE') return error.message
  return error.response?.data?.detail || error.response?.data?.message || 'Could not reach the DOCUSAGE AI API. Check the connection and try again.'
}

export default api