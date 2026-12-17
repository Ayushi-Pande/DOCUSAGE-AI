import { Check, LogOut, Moon, Phone, Sun, UserRound } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import useApp from '../hooks/useApp.js'
import useWorkspace from '../hooks/useWorkspace.js'
import './Profile.css'

function displayDate(value) {
  if (!value) return 'Not available'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? 'Not available' : new Intl.DateTimeFormat(undefined, { dateStyle: 'long' }).format(date)
}

export default function Profile() {
  const { workspace, endWorkspace } = useWorkspace()
  const { theme, setTheme } = useApp()
  const navigate = useNavigate()
  const name = workspace?.full_name || 'DOCUSAGE workspace'
  const mobileNumber = workspace?.mobile_number || 'Not provided'
  const initials = name.split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase()
  const themes = [{ id: 'light', label: 'Light appearance', icon: Sun }, { id: 'dark', label: 'Dark appearance', icon: Moon }, { id: 'system', label: 'Use system setting', icon: UserRound }]

  function logout() {
    endWorkspace()
    navigate('/login', { replace: true })
  }

  return (
    <div className="feature-page profile-page">
      <div className="section-intro"><div><div className="eyebrow">YOUR WORKSPACE</div><h2>Profile</h2><p>Your name and mobile number.</p></div></div>
      <section className="profile-card" aria-label="Profile information">
        <div className="profile-identity"><div className="profile-avatar-large">{initials}</div><strong>{name}</strong><small>Workspace profile</small></div>
        <div className="profile-details">
          <div className="profile-detail"><span>Full name</span><strong>{name}</strong></div>
          <div className="profile-detail"><span>Mobile number</span><strong><Phone size={13} /> {mobileNumber}</strong></div>
          <div className="profile-detail"><span>Workspace created</span><strong>{displayDate(workspace?.created_at)}</strong></div>
        </div>
      </section>
      <section className="profile-preferences" aria-labelledby="profile-preferences-title"><h3 id="profile-preferences-title">Appearance</h3><div className="profile-theme-options" role="group" aria-label="Appearance preference">{themes.map(({ id, label, icon: Icon }) => <button key={id} aria-pressed={theme === id} onClick={() => setTheme(id)} type="button"><Icon size={15} />{label}{theme === id && <Check size={14} />}</button>)}</div></section>
      <div className="profile-actions"><button className="profile-logout" onClick={logout} type="button"><LogOut size={15} />Log out</button></div>
    </div>
  )
}