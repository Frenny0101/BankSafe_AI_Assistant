// =====================================================================
// BankSafe AI — Application Router
// ---------------------------------------------------------------------
// Phase 1 routes only. Layouts provide navigation; protected routes
// enforce frontend-only role checks (UI helpers, NOT security).
// =====================================================================

import { Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider } from './context/AuthContext'
import { CustomerLayout, AdminLayout, PublicLayout } from './components/Layouts'
import {
  CustomerProtectedRoute,
  AdminProtectedRoute,
  PublicOnlyRoute
} from './components/ProtectedRoutes'

// Login / Register pages
import { Login } from './pages/customer/Login'
import { Register } from './pages/customer/Register'
import { AdminLogin } from './pages/admin/AdminLogin'

// Customer portal pages
import { Dashboard } from './pages/customer/Dashboard'
import { Transactions } from './pages/customer/Transactions'
import { Cards } from './pages/customer/Cards'
import { AIAssistant } from './pages/customer/AIAssistant'
import { Profile } from './pages/customer/Profile'

// Admin portal pages
import { SecurityOverview } from './pages/admin/SecurityOverview'
import { PolicyManagement } from './pages/admin/PolicyManagement'
import { SecurityMonitoring } from './pages/admin/SecurityMonitoring'
import { AISafetyEvaluation } from './pages/admin/AISafetyEvaluation'
import { UserManagement } from './pages/admin/UserManagement'

/* ------------------------------------------------------------------ */
/* Router configuration                                               */
/* ------------------------------------------------------------------ */

export const AppRoutes = () => {
  return (
    <Routes>
      {/* ---------- PUBLIC ROUTES ---------- */}

      {/* Customer Login */}
      <Route
        path="/login"
        element={
          <PublicOnlyRoute>
            <PublicLayout title="Welcome Back" subtitle="Sign in to the customer portal">
              <Login />
            </PublicLayout>
          </PublicOnlyRoute>
        }
      />

      {/* Customer Register */}
      <Route
        path="/register"
        element={
          <PublicOnlyRoute>
            <PublicLayout title="Create Account" subtitle="Start using the BankSafe AI simulator">
              <Register />
            </PublicLayout>
          </PublicOnlyRoute>
        }
      />

      {/* Admin Login */}
      <Route
        path="/admin/login"
        element={
          <PublicOnlyRoute>
            <PublicLayout title="Administrator Portal" subtitle="Sign in to the admin portal">
              <AdminLogin />
            </PublicLayout>
          </PublicOnlyRoute>
        }
      />

      {/* ---------- CUSTOMER PORTAL (frontend-protected) ---------- */}

      {/* CustomerLayout wraps all customer portal pages */}
      <Route
        path="/dashboard"
        element={
          <CustomerProtectedRoute>
            <CustomerLayout>
              <Dashboard />
            </CustomerLayout>
          </CustomerProtectedRoute>
        }
      />

      <Route
        path="/transactions"
        element={
          <CustomerProtectedRoute>
            <CustomerLayout>
              <Transactions />
            </CustomerLayout>
          </CustomerProtectedRoute>
        }
      />

      <Route
        path="/cards"
        element={
          <CustomerProtectedRoute>
            <CustomerLayout>
              <Cards />
            </CustomerLayout>
          </CustomerProtectedRoute>
        }
      />

      <Route
        path="/ai-assistant"
        element={
          <CustomerProtectedRoute>
            <CustomerLayout>
              <AIAssistant />
            </CustomerLayout>
          </CustomerProtectedRoute>
        }
      />

      <Route
        path="/profile"
        element={
          <CustomerProtectedRoute>
            <CustomerLayout>
              <Profile />
            </CustomerLayout>
          </CustomerProtectedRoute>
        }
      />

      {/* ---------- ADMINISTRATOR PORTAL (frontend-protected) ---------- */}

      {/* AdminLayout wraps all admin portal pages */}
      <Route
        path="/admin/security"
        element={
          <AdminProtectedRoute>
            <AdminLayout>
              <SecurityOverview />
            </AdminLayout>
          </AdminProtectedRoute>
        }
      />

      <Route
        path="/admin/policies"
        element={
          <AdminProtectedRoute>
            <AdminLayout>
              <PolicyManagement />
            </AdminLayout>
          </AdminProtectedRoute>
        }
      />

      <Route
        path="/admin/monitoring"
        element={
          <AdminProtectedRoute>
            <AdminLayout>
              <SecurityMonitoring />
            </AdminLayout>
          </AdminProtectedRoute>
        }
      />

      <Route
        path="/admin/evaluation"
        element={
          <AdminProtectedRoute>
            <AdminLayout>
              <AISafetyEvaluation />
            </AdminLayout>
          </AdminProtectedRoute>
        }
      />

      <Route
        path="/admin/users"
        element={
          <AdminProtectedRoute>
            <AdminLayout>
              <UserManagement />
            </AdminLayout>
          </AdminProtectedRoute>
        }
      />

      {/* Redirects */}
      <Route path="/" element={<Navigate to="/dashboard" replace />} />
      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  )
}

// Root App component — wires providers and router.
export const App = () => {
  return (
    <AuthProvider>
      <AppRoutes />
    </AuthProvider>
  )
}
