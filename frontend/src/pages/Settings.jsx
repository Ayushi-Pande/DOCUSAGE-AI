import { useState } from 'react'
import axios from 'axios'
import { AlertCircle, Check, ChevronDown, KeyRound, LoaderCircle, Monitor, Moon, Sun, UserRound, Users, Wifi, WifiOff } from 'lucide-react'
import useApp from '../hooks/useApp.js'
import useAuth from '../hooks/useAuth.js'
import { getApiError } from '../services/api.js'

export default function Settings() {
  const { theme, setTheme } = useApp()
  const { user } = useAuth()
  const [name, setName] = useState(user?.full_name || user?.name || '')
  const [workspace, setWorkspace] = useState(user?.workspace_name || 'Personal workspace')
  const [apiBaseUrl, setApiBaseUrl] = useState(import.meta.env.VITE_API_URL || '')
  const [connection, setConnection] = useState({ state: 'idle', message: '' })
  const [saveMessage, setSaveMessage] = useState({ state: 'idle', text: '' })
  const [saving, setSaving] = useState(false)
  const [verifying, setVerifying] = useState(false)
  const initials = name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase() || 'U'

  async function verifyConnection() {
    const trimmedUrl = apiBaseUrl.trim()
    let parsedUrl
    try {
      parsedUrl = new URL(trimmedUrl)
      if (!['http:', 'https:'].includes(parsedUrl.protocol)) throw new Error('Unsupported protocol')
    } catch {
      setConnection({ state: 'error', message: 'Enter a valid API base URL using http:// or https://.' })
      return
    }

    setVerifying(true)
    setConnection({ state: 'checking', message: 'Checking the API OpenAPI document…' })
    const normalizedUrl = parsedUrl.toString().replace(/\/$/, '')
    try {
      const connectionClient = axios.create({ baseURL: normalizedUrl, timeout: 8000 })
      const response = await connectionClient.get('/openapi.json')
      if (response.status < 200 || response.status >= 300) throw new Error(`Unexpected response: ${response.status}`)
      if (typeof response.data?.openapi !== 'string' || typeof response.data?.paths !== 'object') {
        setConnection({ state: 'error', message: 'The server responded, but did not return a valid OpenAPI document.' })
        return
      }
      setConnection({ state: 'connected', message: 'API responded with its OpenAPI document.' })
    } catch (error) {
      setConnection({ state: 'error', message: getApiError(error) })
    } finally {
      setVerifying(false)
    }
  }

  async function saveSettings(event) {
    event.preventDefault()
    setSaveMessage({ state: 'idle', text: '' })
    if (!name.trim() || !workspace.trim()) {
      setSaveMessage({ state: 'error', text: 'Enter a full name and workspace name before saving.' })
      return
    }
    setSaving(true)
    await new Promise((resolve) => window.requestAnimationFrame(resolve))
    try {
      window.localStorage.setItem('docusage-theme', theme)
      setSaveMessage({ state: 'success', text: 'Appearance preference saved. Profile and workspace edits are not synced by the current backend.' })
    } catch {
      setSaveMessage({ state: 'error', text: 'Could not save your appearance preference in this browser.' })
    } finally {
      setSaving(false)
    }
  }

  const themes = [{ id: 'light', label: 'Light', icon: Sun }, { id: 'dark', label: 'Dark', icon: Moon }, { id: 'system', label: 'System', icon: Monitor }]
  const connectionIcon = connection.state === 'connected' ? Wifi : connection.state === 'checking' ? LoaderCircle : WifiOff
  const ConnectionIcon = connectionIcon

  return (
    <div className="feature-page settings-page">
      <div className="section-intro">
        <div><div className="eyebrow">PREFERENCES</div><h2>Settings</h2><p>Profile, workspace, connection, and appearance.</p></div>
      </div>
      <form onSubmit={saveSettings} noValidate>
        <section className="settings-section" aria-labelledby="settings-profile-title">
          <div className="settings-section-heading"><span className="settings-heading-icon"><UserRound size={17} /></span><div><h3 id="settings-profile-title">Profile</h3><p>Your personal workspace identity</p></div></div>
          <div className="settings-profile-row"><div className="settings-avatar" role="img" aria-label={`Profile initials ${initials}`}>{initials}</div><div className="settings-fields">
            <label htmlFor="profile-name">Full name<input id="profile-name" autoComplete="name" maxLength={100} value={name} onChange={(event) => setName(event.target.value)} required /></label>
            <label htmlFor="profile-email">Email address<input id="profile-email" autoComplete="email" placeholder="Not configured" type="email" readOnly value={user?.email || ''} aria-describedby="email-note" /><small id="email-note">Email is managed by your account provider.</small></label>
          </div></div>
        </section>
        <section className="settings-section" aria-labelledby="settings-workspace-title">
          <div className="settings-section-heading"><span className="settings-heading-icon"><Users size={17} /></span><div><h3 id="settings-workspace-title">Workspace</h3><p>Shared settings for your organization</p></div></div>
          <div className="settings-fields">
            <label htmlFor="workspace-name">Workspace name<input id="workspace-name" maxLength={100} value={workspace} onChange={(event) => setWorkspace(event.target.value)} required /></label>
            <div className="settings-readonly-field"><span>Workspace plan</span><div className="readonly-setting">Pro plan <span>DEMO WORKSPACE</span></div></div>
          </div>
        </section>
        <section className="settings-section" aria-labelledby="settings-api-title">
          <div className="settings-section-heading"><span className="settings-heading-icon"><KeyRound size={17} /></span><div><h3 id="settings-api-title">API connection</h3><p>App requests use VITE_API_URL from the frontend environment. This checks the entered URL only.</p></div></div>
          <div className="settings-api-row">
            <label htmlFor="api-base-url">API base URL<input id="api-base-url" type="url" inputMode="url" autoComplete="url" value={apiBaseUrl} onChange={(event) => { setApiBaseUrl(event.target.value); setConnection({ state: 'idle', message: '' }) }} /></label>
            <button type="button" className="button button-secondary verify-button" onClick={verifyConnection} disabled={verifying}><ConnectionIcon size={16} className={verifying ? 'settings-spinner' : ''} />{verifying ? 'Verifying…' : 'Verify connection'}</button>
          </div>
          <div className={`api-settings-card connection-${connection.state}`} aria-live="polite">
            <div className="api-connection-icon"><ConnectionIcon size={17} className={verifying ? 'settings-spinner' : ''} /></div>
            <div className="api-connection-copy"><strong>{connection.state === 'connected' ? 'Connection verified' : connection.state === 'checking' ? 'Checking connection' : connection.state === 'error' ? 'Connection failed' : 'Connection not verified'}</strong><span>{connection.message || 'The backend has not been checked yet.'}</span></div>
            <span className="api-connection-status"><i />{connection.state === 'connected' ? 'Connected' : connection.state === 'checking' ? 'Checking' : 'Not connected'}</span>
          </div>
          {connection.state === 'error' && <p className="settings-connection-error" role="alert"><AlertCircle size={16} />{connection.message}</p>}
          <details className="api-endpoints">
            <summary><span>Endpoint documentation</span><ChevronDown size={16} aria-hidden="true" /></summary>
            <div className="api-endpoint-list"><code>POST /api/documents/upload</code><code>GET /api/documents</code><code>POST /api/chat/ask</code><code>POST /api/search</code><code>POST /api/compare</code><code>GET /openapi.json</code></div>
          </details>
        </section>
        <section className="settings-section" aria-labelledby="settings-appearance-title">
          <div className="settings-section-heading"><span className="settings-heading-icon"><Monitor size={17} /></span><div><h3 id="settings-appearance-title">Appearance</h3><p>Choose the interface theme</p></div></div>
          <div className="theme-options" role="group" aria-label="Theme preference">{themes.map(({ id, label, icon: Icon }) => <button type="button" className={`theme-option ${theme === id ? 'theme-selected' : ''}`} aria-pressed={theme === id} onClick={() => { setTheme(id); setSaveMessage({ state: 'idle', text: '' }) }} key={id}><Icon size={17} /><span>{label}</span>{theme === id && <Check size={16} aria-hidden="true" />}</button>)}</div>
        </section>
        <div className="settings-save-row"><span className={`settings-save-message save-${saveMessage.state}`} role="status" aria-live="polite">{saveMessage.text}</span><button className="button button-primary" type="submit" disabled={saving}>{saving ? <><LoaderCircle size={16} className="settings-spinner" />Saving…</> : <><Check size={16} />Save preferences</>}</button></div>
      </form>
    </div>
  )
}