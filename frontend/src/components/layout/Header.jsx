import { ChevronDown, Command, Menu, Search } from 'lucide-react'
import { useEffect } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import useWorkspace from '../../hooks/useWorkspace.js'

const titles = { '/': ['Overview', 'Your research workspace at a glance'], '/documents': ['My documents', 'Manage your knowledge library'], '/assistant': ['AI assistant', 'Ask questions across your documents'], '/search': ['Smart search', 'Find the exact evidence you need'], '/summaries': ['Summaries', 'Turn long documents into clear takeaways'], '/compare': ['Compare documents', 'Review overlap and potential conflicts'], '/analytics': ['Analytics', 'Understand your workspace activity'], '/settings': ['Settings', 'Manage your workspace preferences'], '/profile': ['Profile', 'Your workspace details'] }

export default function Header({ onMenu }) {
  const location = useLocation()
  const navigate = useNavigate()
  const { workspace } = useWorkspace()
  const [title, subtitle] = titles[location.pathname] || titles['/']
  const isDashboard = location.pathname === '/'
  const displayName = workspace?.full_name || 'Your workspace'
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
        <button className="profile-button" onClick={() => navigate('/profile')} aria-label={`Open ${displayName} profile`}><span className="top-avatar">{initials}</span><span className="top-profile-name">{firstName}</span><ChevronDown size={14} /></button>
      </div>
    </header>
  )
}