// =====================================================================
// BankSafe AI — Application Router
// ---------------------------------------------------------------------
// Uses React Router v6 nested layout routes so <Outlet /> in
// CustomerLayout and AdminLayout renders the active page.
//
// SECURITY NOTE:
// ProtectedRoute role checks are FRONTEND UI HELPERS ONLY — they are
// NOT real authorization controls. Anyone can edit browser state or
// localStorage. The Express backend (Phase 2) must verify every request
// server-side using signed JWTs and database-backed roles.
// =====================================================================

import { Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider } from './context/AuthContext'
import { CurrencyProvider } from './context/CurrencyContext'
import { CustomerLayout, AdminLayout, PublicLayout } from './components/Layouts'
import {
  CustomerProtectedRoute,
  AdminProtectedRoute,
  PublicOnlyRoute
} from './components/ProtectedRoutes'

// Public auth pages
import { Login } from './pages/customer/Login'
import { Register } from './pages/customer/Register'
import { AdminLogin } from './pages/admin/AdminLogin'

// Customer portal pages
import { Dashboard } from './pages/customer/Dashboard'
import { Transactions } from './pages/customer/Transactions'
import { Cards } from './pages/customer/Cards'
import { AIAssistant } from './pages/customer/AIAssistant'
import { Profile } from './pages/customer/Profile'

// Administrator portal pages
import { SecurityOverview } from './pages/admin/SecurityOverview'
import { PolicyManagement } from './pages/admin/PolicyManagement'
import { SecurityMonitoring } from './pages/admin/SecurityMonitoring'
import { AISafetyEvaluation } from './pages/admin/AISafetyEvaluation'
import { UserManagement } from './pages/admin/UserManagement'

export const AppRoutes = () => {
  return (
    <Routes>
      {/* ---------- PUBLIC AUTH ROUTES ---------- */}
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
      <Route
        path="/admin/login"
        element={
          <PublicOnlyRoute>
            <PublicLayout
              title="Administrator Portal"
              subtitle="Sign in with a demo administrator account"
            >
              <AdminLogin />
            </PublicLayout>
          </PublicOnlyRoute>
        }
      />

      {/* ---------- CUSTOMER PORTAL (frontend-protected UI routes) ---------- */}
      <Route
        element={
          <CustomerProtectedRoute>
            <CustomerLayout />
          </CustomerProtectedRoute>
        }
      >
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/transactions" element={<Transactions />} />
        <Route path="/cards" element={<Cards />} />
        <Route path="/ai-assistant" element={<AIAssistant />} />
        <Route path="/profile" element={<Profile />} />
      </Route>

      {/* ---------- ADMINISTRATOR PORTAL (frontend-protected UI routes) ---------- */}
      <Route
        element={
          <AdminProtectedRoute>
            <AdminLayout />
          </AdminProtectedRoute>
        }
      >
        <Route path="/admin/security" element={<SecurityOverview />} />
        <Route path="/admin/policies" element={<PolicyManagement />} />
        <Route path="/admin/monitoring" element={<SecurityMonitoring />} />
        <Route path="/admin/evaluation" element={<AISafetyEvaluation />} />
        <Route path="/admin/users" element={<UserManagement />} />
      </Route>

      {/* ---------- FALLBACK REDIRECTS ---------- */}
      <Route path="/" element={<Navigate to="/dashboard" replace />} />
      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  )
}

export const App = () => (
  <AuthProvider>
    <CurrencyProvider>
      <AppRoutes />
    </CurrencyProvider>
  </AuthProvider>
)

export default App
