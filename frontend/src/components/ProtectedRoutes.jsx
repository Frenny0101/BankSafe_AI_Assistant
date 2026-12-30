// =====================================================================
// BankSafe AI — PROTECTED ROUTE WRAPPERS
// ---------------------------------------------------------------------
// These components wrap page routes to enforce frontend navigation logic.
// =====================================================================
// IMPORTANT FRONTEND DISCLAIMER:
// The role checks in these components are UI helpers only — they are NOT
// real authorization controls. The backend must always verify:
//   • user ownership of the account
//   • user role permissions
//   • transaction ownership
//   • request legitimacy
// 
// Frontend-only checks prevent casual navigation between customer and admin pages
// from a logged-in user's perspective but CANNOT replace server-side
// enforcement. All API calls must be validated by the backend service layer.
//
// =====================================================================

import { Navigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

/* ---------------------------------------------------------------
   CustomerProtectedRoute
   - Only allow 'customer' role to proceed.
   - Redirect authenticated admins to their portal.
   - Redirect unauthenticated users to login.
   --------------------------------------------------------------- */

export const CustomerProtectedRoute = ({ children }) => {
  const { user, isAuthenticated, isLoading } = useAuth()

  // While loading, show a spinner so the page isn't blank.
  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Spinner />
      </div>
    )
  }

  // If not authenticated, send to login (preserve intended destination).
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />
  }

  // Frontend-only role check — NOT a security control.
  // If the user somehow has admin role, send them to admin portal.
  if (user && user.role === 'administrator') {
    return <Navigate to="/admin/security" replace />
  }

  // Otherwise render the children (the customer page).
  return children
}

/* ---------------------------------------------------------------
   AdminProtectedRoute
   - Only allow 'administrator' role to proceed.
   - Redirect authenticated customers to their portal.
   - Redirect unauthenticated users to admin login.
   --------------------------------------------------------------- */

export const AdminProtectedRoute = ({ children }) => {
  const { user, isAuthenticated, isLoading } = useAuth()

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Spinner />
      </div>
    )
  }

  if (!isAuthenticated) {
    return <Navigate to="/admin/login" replace />
  }

  // Frontend-only role check — NOT a security control.
  if (user && user.role === 'customer') {
    return <Navigate to="/dashboard" replace />
  }

  return children
}

/* ---------------------------------------------------------------
   PublicOnlyRoute
   - Redirect authenticated users away from login/register.
   - Allow unauthenticated users through.
   --------------------------------------------------------------- */

export const PublicOnlyRoute = ({ children }) => {
  const { isAuthenticated, isLoading } = useAuth()

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Spinner />
      </div>
    )
  }

  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />
  }

  return children
}
