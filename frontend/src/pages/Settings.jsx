import { useState } from 'react'
import { AlertCircle, Check, ChevronDown, KeyRound, LoaderCircle, Monitor, Moon, Sun, Wifi, WifiOff } from 'lucide-react'
import useApp from '../hooks/useApp.js'
import { apiBaseUrl, checkApiConnection, getApiError } from '../services/api.js'

const themes = [
  { id: 'light', label: 'Light', icon: Sun },
  { id: 'dark', label: 'Dark', icon: Moon },
  { id: 'system', label: 'System', icon: Monitor },
]

export default function Settings() {
  const { theme, setTheme } = useApp()
  const [apiUrl, setApiUrl] = useState(apiBaseUrl)
  const [connection, setConnection] = useState({ state: 'idle', message: '' })
  const [checking, setChecking] = useState(false)
  const ConnectionIcon = connection.state === 'connected' ? Wifi : checking ? LoaderCircle : WifiOff

  async function verifyConnection() {
    let normalizedUrl
    try {
      normalizedUrl = new URL(apiUrl.trim()).toString().replace(/\/$/, '')
    } catch {
      setConnection({ state: 'error', message: 'Enter a valid API base URL using http:// or https://.' })
      return
    }
    if (!['http:', 'https:'].includes(new URL(normalizedUrl).protocol)) {
      setConnection({ state: 'error', message: 'Enter a valid API base URL using http:// or https://.' })
      return
    }

    setChecking(true)
    setConnection({ state: 'checking', message: 'Checking the API OpenAPI document…' })
    try {
      const response = await checkApiConnection(normalizedUrl)
      if (typeof response.data?.openapi !== 'string' || typeof response.data?.paths !== 'object') {
        setConnection({ state: 'error', message: 'The server did not return a valid OpenAPI document.' })
        return
      }
      setConnection({ state: 'connected', message: 'API responded with its OpenAPI document.' })
    } catch (error) {
      setConnection({ state: 'error', message: getApiError(error) })
    } finally {
      setChecking(false)
    }
  }

  return (
    <div className="feature-page settings-page">
      <div className="section-intro">
        <div><div className="eyebrow">PREFERENCES</div><h2>Settings</h2><p>Connection and appearance.</p></div>
      </div>
      <section className="settings-section" aria-labelledby="settings-api-title">
        <div className="settings-section-heading"><span className="settings-heading-icon"><KeyRound size={17} /></span><div><h3 id="settings-api-title">API connection</h3><p>App requests use VITE_API_URL. This checks the entered URL only.</p></div></div>
        <div className="settings-api-row">
          <label htmlFor="api-base-url">API base URL<input id="api-base-url" type="url" inputMode="url" autoComplete="url" value={apiUrl} onChange={(event) => { setApiUrl(event.target.value); setConnection({ state: 'idle', message: '' }) }} /></label>
          <button type="button" className="button button-secondary verify-button" onClick={verifyConnection} disabled={checking}><ConnectionIcon size={16} className={checking ? 'settings-spinner' : ''} />{checking ? 'Checking…' : 'Verify connection'}</button>
        </div>
        <div className={`api-settings-card connection-${connection.state}`} aria-live="polite">
          <div className="api-connection-icon"><ConnectionIcon size={17} className={checking ? 'settings-spinner' : ''} /></div>
          <div className="api-connection-copy"><strong>{connection.state === 'connected' ? 'Connection verified' : connection.state === 'checking' ? 'Checking connection' : connection.state === 'error' ? 'Connection failed' : 'Connection not checked'}</strong><span>{connection.message || 'The API has not been checked yet.'}</span></div>
          <span className="api-connection-status"><i />{connection.state === 'connected' ? 'Connected' : checking ? 'Checking' : 'Not checked'}</span>
        </div>
        {connection.state === 'error' && <p className="settings-connection-error" role="alert"><AlertCircle size={16} />{connection.message}</p>}
        <details className="api-endpoints">
          <summary><span>Available API endpoints</span><ChevronDown size={16} aria-hidden="true" /></summary>
          <div className="api-endpoint-list"><code>POST /api/workspaces</code><code>GET /api/workspaces/me</code><code>POST /api/documents/upload</code><code>GET /api/documents</code><code>POST /api/chat/ask</code><code>POST /api/search</code><code>POST /api/compare</code></div>
        </details>
      </section>
      <section className="settings-section" aria-labelledby="settings-appearance-title">
        <div className="settings-section-heading"><span className="settings-heading-icon"><Monitor size={17} /></span><div><h3 id="settings-appearance-title">Appearance</h3><p>Choose the interface theme.</p></div></div>
        <div className="theme-options" role="group" aria-label="Theme preference">{themes.map(({ id, label, icon: Icon }) => <button type="button" className={`theme-option ${theme === id ? 'theme-selected' : ''}`} aria-pressed={theme === id} onClick={() => setTheme(id)} key={id}><Icon size={17} /><span>{label}</span>{theme === id && <Check size={16} aria-hidden="true" />}</button>)}</div>
      </section>
    </div>
  )
}
