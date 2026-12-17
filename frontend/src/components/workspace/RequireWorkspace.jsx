import { Navigate, Outlet, useLocation } from 'react-router-dom'
import LoadingSkeleton from '../common/LoadingSkeleton.jsx'
import useWorkspace from '../../hooks/useWorkspace.js'

export default function RequireWorkspace() {
  const { status, workspace } = useWorkspace()
  const location = useLocation()

  if (status === 'checking') return <LoadingSkeleton />
  if (!workspace) return <Navigate to="/login" replace state={{ from: location }} />
  return <Outlet />
}