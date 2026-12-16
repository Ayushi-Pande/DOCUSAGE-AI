import { useState } from 'react'
import { Outlet } from 'react-router-dom'
import Sidebar from './Sidebar.jsx'
import Header from './Header.jsx'

export default function MainLayout() {
  const [menuOpen, setMenuOpen] = useState(false)
  return <div className="app-shell"><Sidebar open={menuOpen} onClose={() => setMenuOpen(false)} /><main className="main-area"><Header onMenu={() => setMenuOpen(true)} /><div className="page-content"><Outlet /></div><footer className="app-footer"><span><i className="status-dot" /> API connection not verified</span><span>DOCUSAGE AI <b>·</b> Every detail matters.</span></footer></main></div>
}