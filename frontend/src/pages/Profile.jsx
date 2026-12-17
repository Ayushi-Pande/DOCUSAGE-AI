import { useState } from 'react'
import { Check, LogOut, Mail, Moon, Sun, UserRound } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import useApp from '../hooks/useApp.js'
import useAuth from '../hooks/useAuth.js'
import { getApiError } from '../services/api.js'
import { AuthNotice } from '../components/auth/AuthFrame.jsx'

function displayDate(value) {
  if (!value) return 'Not provided by account provider'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? 'Not provided by account provider' : new Intl.DateTimeFormat(undefined, { dateStyle: 'long' }).format(date)
}

export default function Profile() {
  const { user, signOut } = useAuth()
  const { theme, setTheme } = useApp()
  const navigate = useNavigate()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const name = user?.full_name || user?.name || 'DOCUSAGE user'
  const email = user?.email || 'Not provided by account provider'
  const phone = [user?.country_code, user?.phone_number || user?.phone].filter(Boolean).join(' ') || 'Not provided by account provider'
  const avatar = user?.avatar_url || user?.picture || user?.profile_image
  const initials = name.split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase()
  const themes = [{ id: 'light', label: 'Light appearance', icon: Sun }, { id: 'dark', label: 'Dark appearance', icon: Moon }, { id: 'system', label: 'Use system setting', icon: UserRound }]

  async function logout() {
    setError('')
    setBusy(true)
    try {
      await signOut()
      navigate('/login', { replace: true })
    } catch (requestError) {
      setError(getApiError(requestError))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="feature-page profile-page">
      <div className="section-intro"><div><div className="eyebrow">YOUR ACCOUNT</div><h2>Profile</h2><p>Personal information and account preferences.</p></div></div>
      <AuthNotice>{error}</AuthNotice>
      <section className="profile-card" aria-label="Profile information">
        <div className="profile-identity"><div className="profile-avatar-large">{avatar ? <img src={avatar} alt="" /> : initials}</div><strong>{name}</strong><small>Individual account</small></div>
        <div className="profile-details">
          <div className="profile-detail"><span>Full name</span><strong>{name}</strong></div>
          <div className="profile-detail"><span>Email address</span><strong>{email}</strong><span className={`profile-status ${user?.email_verified ? 'is-verified' : ''}`}><Mail size={13} />{user?.email_verified ? 'Verified' : 'Not verified'}</span></div>
          <div className="profile-detail"><span>Phone number</span><strong>{phone}</strong><span className={`profile-status ${user?.phone_verified ? 'is-verified' : ''}`}>{user?.phone_verified ? 'Verified' : 'Not verified'}</span></div>
          <div className="profile-detail"><span>Account created</span><strong>{displayDate(user?.created_at || user?.createdAt)}</strong></div>
        </div>
      </section>
      <section className="profile-preferences" aria-labelledby="profile-preferences-title"><h3 id="profile-preferences-title">Preferences</h3><p>Appearance is saved in this browser. Other preferences require provider support.</p><div className="profile-theme-options" role="group" aria-label="Appearance preference">{themes.map(({ id, label, icon: Icon }) => <button key={id} aria-pressed={theme === id} onClick={() => setTheme(id)} type="button"><Icon size={15} />{label}{theme === id && <Check size={14} />}</button>)}</div></section>
      <div className="profile-actions"><button className="profile-logout" disabled={busy} onClick={logout} type="button"><LogOut size={15} />{busy ? 'Signing out…' : 'Log out'}</button></div>
    </div>
  )
}