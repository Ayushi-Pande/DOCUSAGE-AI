import api, { apiBaseUrl } from './api.js'
import { clearWorkspaceSession, setWorkspaceSession } from './workspaceSession.js'

export async function createWorkspace(fullName, mobileNumber) {
  if (!apiBaseUrl) throw new Error('Workspace API is not configured. Set VITE_API_URL and try again.')
  clearWorkspaceSession()
  const { data } = await api.post('/api/workspaces', {
    full_name: fullName.trim(),
    mobile_number: mobileNumber.trim(),
  })
  if (!data?.workspace?.id || !data?.workspace_key) {
    throw new Error('The server did not create a valid workspace session.')
  }
  setWorkspaceSession({
    workspaceId: data.workspace.id,
    workspaceKey: data.workspace_key,
  })
  return data.workspace
}

export async function getCurrentWorkspace() {
  const { data } = await api.get('/api/workspaces/me')
  return data.workspace
}

export function clearCurrentWorkspace() {
  clearWorkspaceSession()
}
