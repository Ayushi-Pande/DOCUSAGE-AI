import axios from 'axios'

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:8000',
  timeout: 20000,
})

export function getApiError(error) {
  return error.response?.data?.detail || error.response?.data?.message || 'Could not reach the DOCUSAGE AI API. Check the connection and try again.'
}

export default api