const STORAGE_KEY = 'docusage.workspace.v1'
let memorySession = null

export function getWorkspaceSession() {
  if (memorySession) return memorySession
  try {
    const stored = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || 'null')
    if (stored?.workspaceId && stored?.workspaceKey) {
      memorySession = stored
      return memorySession
    }
  } catch {
    try {
      window.localStorage.removeItem(STORAGE_KEY)
    } catch {}
  }
  return null
}

export function setWorkspaceSession(session) {
  memorySession = session
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(session))
  } catch {
    memorySession = session
  }
}

export function clearWorkspaceSession() {
  memorySession = null
  try {
    window.localStorage.removeItem(STORAGE_KEY)
  } catch {}
}
