import { useContext } from 'react'
import WorkspaceContext from '../context/WorkspaceContext.js'

export default function useWorkspace() {
  return useContext(WorkspaceContext)
}
