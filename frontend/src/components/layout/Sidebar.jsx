import { NavLink, useNavigate } from 'react-router-dom'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { Activity, BookOpenText, Bot, ChevronDown, FileSearch, Files, GitCompareArrows, LayoutDashboard, Settings2, Sparkles, X } from 'lucide-react'
import useWorkspace from '../../hooks/useWorkspace.js'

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
  const { workspace } = useWorkspace()
  const displayName = workspace?.full_name || 'Your workspace'
  const workspaceName = workspace?.mobile_number || 'Private workspace'
  const initials = displayName.split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase()
  const reduceMotion = useReducedMotion()
  const indicatorTransition = reduceMotion ? { duration: 0 } : { type: 'spring', stiffness: 420, damping: 34 }
  return (
    <>
      <AnimatePresence>{open && <motion.button className="sidebar-scrim visible" onClick={onClose} aria-label="Close navigation" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={reduceMotion ? { duration: 0 } : { duration: 0.18 }} />}</AnimatePresence>
      <aside className={`sidebar ${open ? 'sidebar-open' : ''}`}>
        <div className="brand-row">
          <div className="brand-mark"><BookOpenText size={20} strokeWidth={2.1} /></div>
          <div className="brand-name">DOCUSAGE <span>AI</span></div>
          <button className="icon-button sidebar-close" onClick={onClose} aria-label="Close navigation"><X size={18} /></button>
        </div>
        <button className="workspace-switcher" onClick={() => { navigate('/settings'); onClose() }} title="Open workspace settings">
          <span className="workspace-avatar">{initials}</span>
          <span className="workspace-label"><strong>{displayName}</strong><small>{workspaceName}</small></span>
          <ChevronDown size={15} />
        </button>
        <div className="nav-caption">WORKSPACE</div>
        <nav className="primary-nav" aria-label="Main navigation">
          {links.map(({ to, label, icon: Icon, end }) => <NavLink key={to} to={to} end={end} onClick={onClose}>{({ isActive }) => <>{isActive && <motion.span className="nav-active-indicator" layoutId="sidebar-active-indicator" transition={indicatorTransition} /> }<Icon size={17} /><span>{label}</span>{label === 'AI assistant' && <span className="nav-new">AI</span>}</>}</NavLink>)}
        </nav>
        <div className="sidebar-bottom">
          <div className="sidebar-promo"><span><Sparkles size={16} /></span><strong>Every Detail Matters</strong><small>Every answer has a source.</small></div>
          <NavLink className="settings-link" to="/settings" onClick={onClose}><Settings2 size={17} /><span>Settings</span></NavLink>
          <div className="profile-row">
            <div className="profile-avatar">{initials}</div>
            <span className="profile-copy"><strong>{displayName}</strong><small>Workspace</small></span>
            <button className="icon-button profile-menu" onClick={() => { navigate('/settings'); onClose() }} title="Open profile settings" aria-label="Open profile settings"><ChevronDown size={16} /></button>
          </div>
        </div>
      </aside>
    </>
  )
}