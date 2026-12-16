import { NavLink, useNavigate } from 'react-router-dom'
import { Activity, BookOpenText, Bot, ChevronDown, Command, FileSearch, Files, GitCompareArrows, LayoutDashboard, Settings2, X } from 'lucide-react'

const links = [
  { to: '/', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/documents', label: 'My documents', icon: Files },
  { to: '/assistant', label: 'AI assistant', icon: Bot },
  { to: '/search', label: 'Smart search', icon: FileSearch },
  { to: '/summaries', label: 'Summaries', icon: BookOpenText },
  { to: '/compare', label: 'Compare documents', icon: GitCompareArrows },
  { to: '/analytics', label: 'Analytics', icon: Activity },
]

export default function Sidebar({ open, onClose }) {
  const navigate = useNavigate()
  return (
    <>
      <button className={`sidebar-scrim ${open ? 'visible' : ''}`} onClick={onClose} aria-label="Close navigation" />
      <aside className={`sidebar ${open ? 'sidebar-open' : ''}`}>
        <div className="brand-row">
          <div className="brand-mark"><Command size={19} strokeWidth={2.2} /></div>
          <div className="brand-name">DOCUSAGE <span>AI</span></div>
          <button className="icon-button sidebar-close" onClick={onClose} aria-label="Close navigation"><X size={18} /></button>
        </div>
        <button className="workspace-switcher" onClick={() => { navigate('/settings'); onClose() }} title="Open workspace settings">
          <span className="workspace-avatar">N</span>
          <span className="workspace-label"><strong>Northstar Labs</strong><small>Research workspace</small></span>
          <ChevronDown size={15} />
        </button>
        <div className="nav-caption">WORKSPACE</div>
        <nav className="primary-nav" aria-label="Main navigation">
          {links.map(({ to, label, icon: Icon, end }) => <NavLink key={to} to={to} end={end} onClick={onClose}><Icon size={17} /><span>{label}</span>{label === 'AI assistant' && <span className="nav-new">AI</span>}</NavLink>)}
        </nav>
        <div className="sidebar-bottom">
          <div className="storage-meter">
            <div className="storage-title"><span>Workspace storage</span><span>38%</span></div>
            <div className="meter-track"><i /></div>
            <small>3.8 GB of 10 GB used</small>
          </div>
          <NavLink className="settings-link" to="/settings" onClick={onClose}><Settings2 size={17} /><span>Settings</span></NavLink>
          <div className="profile-row">
            <div className="profile-avatar">JD</div>
            <span className="profile-copy"><strong>Jordan Davis</strong><small>Pro plan</small></span>
            <button className="icon-button profile-menu" onClick={() => { navigate('/settings'); onClose() }} title="Open profile settings" aria-label="Open profile settings"><ChevronDown size={16} /></button>
          </div>
        </div>
      </aside>
    </>
  )
}