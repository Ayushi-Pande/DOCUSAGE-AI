import { useCallback, useEffect, useMemo, useState } from 'react'
import WorkspaceContext from './WorkspaceContext.js'
import { getApiError } from '../services/api.js'
import {
  clearCurrentWorkspace,
  createWorkspace as createWorkspaceRequest,
  getCurrentWorkspace,
} from '../services/workspaceService.js'
import { getWorkspaceSession } from '../services/workspaceSession.js'

export function WorkspaceProvider({ children }) {
  const [workspace, setWorkspace] = useState(null)
  const [status, setStatus] = useState(() => getWorkspaceSession() ? 'checking' : 'empty')
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    if (!getWorkspaceSession()) return () => { active = false }

    getCurrentWorkspace().then((currentWorkspace) => {
      if (!active) return
      setWorkspace(currentWorkspace)
      setStatus('ready')
    }).catch((requestError) => {
      if (!active) return
      if (requestError.response?.status === 401) clearCurrentWorkspace()
      setWorkspace(null)
      setError(getApiError(requestError))
      setStatus('empty')
    })

    return () => { active = false }
  }, [])

  const startWorkspace = useCallback(async (fullName, mobileNumber) => {
    setStatus('creating')
    setError('')
    try {
      const created = await createWorkspaceRequest(fullName, mobileNumber)
      setWorkspace(created)
      setStatus('ready')
      return created
    } catch (requestError) {
      setWorkspace(null)
      setStatus('empty')
      setError(getApiError(requestError))
      throw requestError
    }
  }, [])

  const endWorkspace = useCallback(() => {
    clearCurrentWorkspace()
    setWorkspace(null)
    setStatus('empty')
    setError('')
  }, [])

  const value = useMemo(() => ({
    workspace,
    status,
    error,
    startWorkspace,
    endWorkspace,
  }), [workspace, status, error, startWorkspace, endWorkspace])

  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>
}
