// =====================================================================
// BankSafe AI — PROTECTED ROUTE WRAPPERS
// ---------------------------------------------------------------------
// SECURITY DISCLAIMER:
// Frontend role checks are UI HELPERS ONLY — they are NOT real
// authorization controls. The Express backend (Phase 2) must verify
// authentication, roles and resource ownership on every API request.
// =====================================================================

import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { Spinner } from './ui'

const LoadingScreen = () => (
  <div className="flex min-h-screen items-center justify-center bg-slate-50">
    <Spinner className="h-8 w-8" />
  </div>
)

export const CustomerProtectedRoute = ({ children }) => {
  const { user, isAuthenticated, isLoading } = useAuth()
  const location = useLocation()

  if (isLoading) return <LoadingScreen />

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />
  }

  // Frontend-only check — NOT a security boundary.
  if (user?.role === 'administrator') {
    return <Navigate to="/admin/security" replace />
  }

  return children
}

export const AdminProtectedRoute = ({ children }) => {
  const { user, isAuthenticated, isLoading } = useAuth()
  const location = useLocation()

  if (isLoading) return <LoadingScreen />

  if (!isAuthenticated) {
    return <Navigate to="/admin/login" state={{ from: location }} replace />
  }

  // Frontend-only check — NOT a security boundary.
  if (user?.role !== 'administrator') {
    return <Navigate to="/dashboard" replace />
  }

  return children
}

export const PublicOnlyRoute = ({ children }) => {
  const { user, isAuthenticated, isLoading } = useAuth()

  if (isLoading) return <LoadingScreen />

  if (isAuthenticated) {
    const destination =
      user?.role === 'administrator' ? '/admin/security' : '/dashboard'
    return <Navigate to={destination} replace />
  }

  return children
}
