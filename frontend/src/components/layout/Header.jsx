import { AlertTriangle, Bell, ChevronDown, Command, Menu, Search } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import Modal from '../common/Modal.jsx'
import useAuth from '../../hooks/useAuth.js'

const titles = { '/': ['Overview', 'Your research workspace at a glance'], '/documents': ['My documents', 'Manage your knowledge library'], '/assistant': ['AI assistant', 'Ask questions across your documents'], '/search': ['Smart search', 'Find the exact evidence you need'], '/summaries': ['Summaries', 'Turn long documents into clear takeaways'], '/compare': ['Compare documents', 'Review overlap and potential conflicts'], '/analytics': ['Analytics', 'Understand your workspace activity'], '/settings': ['Settings', 'Manage your workspace preferences'], '/profile': ['Profile', 'Personal account information'], '/settings/security': ['Security', 'Authentication and account security'] }

export default function Header({ onMenu }) {
  const location = useLocation()
  const navigate = useNavigate()
  const { user } = useAuth()
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const [title, subtitle] = titles[location.pathname] || titles['/']
  const isDashboard = location.pathname === '/'
  const displayName = user?.full_name || user?.name || 'Your account'
  const firstName = displayName.split(/\s+/)[0]
  const initials = displayName.split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase()
  useEffect(() => {
    const handleSearchShortcut = (event) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        navigate('/search')
      }
    }
    window.addEventListener('keydown', handleSearchShortcut)
    return () => window.removeEventListener('keydown', handleSearchShortcut)
  }, [navigate])
  return (
    <header className={`topbar ${isDashboard ? 'topbar-dashboard' : ''}`}>
      <div className="page-heading"><button className="icon-button mobile-menu" onClick={onMenu} aria-label="Open navigation"><Menu size={19} /></button><div><h1>{title}</h1><p>{subtitle}</p></div></div>
      <div className="topbar-actions">
        <button className="global-search" onClick={() => navigate('/search')}><Search size={16} /><span>Search documents...</span><kbd><Command size={11} /> K</kbd></button>
        <button className="workspace-status" onClick={() => navigate('/settings')} title="Open API connection settings"><i /> <span>API unverified</span></button>
        <button className="icon-button notification-button" onClick={() => setNotificationsOpen(true)} aria-label="Notifications: API connection unverified" title="API connection unverified"><Bell size={18} /><i /></button>
        <button className="profile-button" onClick={() => navigate('/profile')} aria-label={`Open ${displayName} profile`}><span className="top-avatar">{initials}</span><span className="top-profile-name">{firstName}</span><ChevronDown size={14} /></button>
      </div>
      <Modal open={notificationsOpen} title="Workspace alert" onClose={() => setNotificationsOpen(false)}><div className="notification-empty"><span className="notification-alert-icon"><AlertTriangle size={17} /></span><strong>API connection not verified</strong><p>Backend availability has not been confirmed. Review the connection details before relying on document results.</p><button className="button button-secondary" onClick={() => { setNotificationsOpen(false); navigate('/settings') }}>Open connection settings</button></div></Modal>
    </header>
  )
}