import { useState } from 'react'
import { Check, KeyRound, Monitor, Moon, Sun, UserRound, Users, WifiOff } from 'lucide-react'
import useApp from '../hooks/useApp.js'

export default function Settings() {
  const { theme, setTheme } = useApp()
  const [name, setName] = useState('Ayushi Pandey')
  const [workspace, setWorkspace] = useState('Northstar Labs')
  const [saved, setSaved] = useState(false)
  function saveSettings(event) { event.preventDefault(); setSaved(true); window.setTimeout(() => setSaved(false), 2500) }
  return <div className="feature-page settings-page"><div className="section-intro"><div><div className="eyebrow">PREFERENCES</div><h2>Settings</h2><p>Profile, workspace, connection, and appearance.</p></div></div>
    <form onSubmit={saveSettings}><section className="settings-section"><div className="settings-section-heading"><span><UserRound size={17} /></span><div><h3>Profile</h3><p>Your personal workspace identity</p></div></div><div className="settings-fields"><label>Full name<input value={name} onChange={(event) => setName(event.target.value)} /></label><label>Email address<input value="" placeholder="Not configured" type="email" readOnly /></label></div></section>
      <section className="settings-section"><div className="settings-section-heading"><span><Users size={17} /></span><div><h3>Workspace</h3><p>Shared settings for your organization</p></div></div><div className="settings-fields"><label>Workspace name<input value={workspace} onChange={(event) => setWorkspace(event.target.value)} /></label><label>Workspace plan<div className="readonly-setting">Pro plan <span>DEMO WORKSPACE</span></div></label></div></section>
      <section className="settings-section"><div className="settings-section-heading"><span><KeyRound size={17} /></span><div><h3>API connection</h3><p>Connection details for your FastAPI backend</p></div></div><div className="api-settings-card"><div className="api-connection-icon"><WifiOff size={17} /></div><div className="api-connection-copy"><strong>Connection not verified</strong><span>API base URL: <code>{import.meta.env.VITE_API_URL || 'http://localhost:8000'}</code></span><small>Set VITE_API_URL in your environment. The frontend does not assume the backend is available.</small></div><span className="api-connection-status"><i /> Not connected</span></div><div className="api-endpoints"><span>Prepared endpoints</span><code>POST /api/documents/upload</code><code>GET /api/documents</code><code>POST /api/chat/ask</code><code>POST /api/search</code><code>POST /api/compare</code></div></section>
      <section className="settings-section"><div className="settings-section-heading"><span><Monitor size={17} /></span><div><h3>Appearance</h3><p>Choose the interface theme</p></div></div><div className="theme-options" role="group" aria-label="Theme preference">{[{ id: 'dark', label: 'Dark', icon: Moon }, { id: 'light', label: 'Light', icon: Sun }, { id: 'system', label: 'System', icon: Monitor }].map(({ id, label, icon: Icon }) => <button type="button" className={`theme-option ${theme === id ? 'theme-selected' : ''}`} onClick={() => setTheme(id)} key={id}><Icon size={16} /><span>{label}</span>{theme === id && <Check size={14} />}</button>)}</div></section>
      <div className="settings-save-row"><span>{saved && <><Check size={14} /> Preferences saved in this session.</>}</span><button className="button button-primary" type="submit">Save preferences</button></div>
    </form>
  </div>
}