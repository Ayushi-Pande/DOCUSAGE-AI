import { useCallback, useEffect, useMemo, useState } from 'react'
import AppContext from './appContext.js'
import useWorkspace from '../hooks/useWorkspace.js'

const demoDocuments = [
  { id: 'demo-1', name: 'Q3 Market Research.pdf', size: 2480000, pages: 42, status: 'Demo data', date: 'Today', demo: true },
  { id: 'demo-2', name: 'Product Requirements v2.pdf', size: 1860000, pages: 28, status: 'Demo data', date: 'Yesterday', demo: true },
  { id: 'demo-3', name: 'Vendor Agreement - Northstar.pdf', size: 3920000, pages: 64, status: 'Demo data', date: 'Dec 12', demo: true },
]

export function AppProvider({ children }) {
  const { workspace } = useWorkspace()
  const [documentState, setDocumentState] = useState({ workspaceId: null, documents: demoDocuments })
  const documents = documentState.workspaceId === workspace?.id ? documentState.documents : demoDocuments
  const setDocuments = useCallback((update) => {
    setDocumentState((current) => {
      const currentDocuments = current.workspaceId === workspace?.id ? current.documents : demoDocuments
      const nextDocuments = typeof update === 'function' ? update(currentDocuments) : update
      return { workspaceId: workspace?.id ?? null, documents: nextDocuments }
    })
  }, [workspace?.id])
  const [theme, setTheme] = useState(() => {
    try {
      const savedTheme = window.localStorage.getItem('docusage-theme')
      return ['dark', 'light', 'system'].includes(savedTheme) ? savedTheme : 'light'
    } catch {
      return 'light'
    }
  })
  const value = useMemo(() => ({ documents, setDocuments, theme, setTheme }), [documents, setDocuments, theme])
  useEffect(() => {
    try {
      window.localStorage.setItem('docusage-theme', theme)
    } catch {}
    const preference = window.matchMedia('(prefers-color-scheme: light)')
    const applyTheme = () => { document.documentElement.dataset.theme = theme === 'system' ? (preference.matches ? 'light' : 'dark') : theme }
    applyTheme()
    if (theme !== 'system') return undefined
    preference.addEventListener('change', applyTheme)
    return () => preference.removeEventListener('change', applyTheme)
  }, [theme])
  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}

