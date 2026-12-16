import { useRef, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { Outlet, useLocation } from 'react-router-dom'
import Sidebar from './Sidebar.jsx'
import Header from './Header.jsx'
import AnimatedToast from '../common/AnimatedToast.jsx'

export default function MainLayout() {
  const [menuOpen, setMenuOpen] = useState(false)
  const [toast, setToast] = useState(null)
  const toastId = useRef(0)
  const location = useLocation()
  const reduceMotion = useReducedMotion()
  const transition = reduceMotion ? { duration: 0 } : { duration: 0.24, ease: [0.22, 1, 0.36, 1] }
  const notify = (message) => setToast({ id: ++toastId.current, message })
  const dismissToast = () => setToast(null)
  return <div className="app-shell"><Sidebar open={menuOpen} onClose={() => setMenuOpen(false)} /><main className="main-area"><Header onMenu={() => setMenuOpen(true)} /><div className="page-content"><AnimatePresence mode="wait" initial={false}><motion.div key={location.pathname} className="route-transition" initial={reduceMotion ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={reduceMotion ? undefined : { opacity: 0, y: -4 }} transition={transition}><Outlet context={{ notify }} /></motion.div></AnimatePresence></div><footer className="app-footer"><span><i className="status-dot" /> API connection not verified</span><span>DOCUSAGE AI <b>·</b> Every detail matters.</span></footer></main><div className="toast-viewport"><AnimatedToast toast={toast} onDismiss={dismissToast} /></div></div>
}