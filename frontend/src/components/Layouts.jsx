// =====================================================================
// BankSafe AI — PORTAL LAYOUTS
// ---------------------------------------------------------------------
// Three layouts:
//   • CustomerLayout — sidebar nav + topbar + <Outlet />
//   • AdminLayout   — dark sidebar nav + topbar + <Outlet />
//   • PublicLayout  — centered card for login / register screens
// =====================================================================

import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import {
  BarChart2,
  CreditCard,
  FileText,
  LayoutDashboard,
  LogOut,
  MessageSquare,
  Shield,
  ShieldCheck,
  User,
  Users
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'

const Logo = () => (
  <div className="flex items-center gap-2">
    <ShieldCheck className="h-7 w-7 text-teal-500" aria-hidden="true" />
    <div>
      <p className="text-base font-bold leading-tight text-white">BankSafe AI</p>
      <p className="text-[11px] uppercase tracking-wider text-navy-300">
        Secure Banking Simulator
      </p>
    </div>
  </div>
)

/* ------------------------------------------------------------------ */
/* CUSTOMER PORTAL LAYOUT                                              */
/* ------------------------------------------------------------------ */

export const CustomerLayout = () => {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  const navItems = [
    { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/transactions', label: 'Transactions', icon: CreditCard },
    { to: '/cards', label: 'Cards', icon: CreditCard },
    { to: '/ai-assistant', label: 'AI Assistant', icon: MessageSquare },
    { to: '/profile', label: 'Profile', icon: User }
  ]

  return (
    <div className="flex min-h-screen bg-slate-50">
      {/* Sidebar */}
      <aside className="flex w-64 shrink-0 flex-col bg-navy-900">
        <div className="border-b border-navy-800 p-5">
          <Logo />
        </div>

        <nav className="flex-1 space-y-1 p-4" aria-label="Customer portal navigation">
          {navItems.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-teal-500/20 text-teal-300'
                    : 'text-navy-300 hover:bg-navy-800 hover:text-white'
                }`
              }
            >
              <Icon className="h-5 w-5" aria-hidden="true" />
              {label}
            </NavLink>
          ))}
        </nav>

        <div className="border-t border-navy-800 p-4">
          <div className="flex items-center gap-3 px-2 py-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-teal-500 text-sm font-bold text-navy-950">
              {user?.name?.charAt(0) || 'C'}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-white">
                {user?.name || 'Customer'}
              </p>
              <p className="truncate text-xs text-navy-400">{user?.email}</p>
            </div>
          </div>
          <button
            onClick={handleLogout}
            className="mt-2 flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-navy-300 transition-colors hover:bg-navy-800 hover:text-red-400"
          >
            <LogOut className="h-5 w-5" aria-hidden="true" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-10 border-b border-slate-200 bg-white px-6 py-4">
          <div className="flex items-center justify-between">
            <p className="text-sm text-slate-500">Customer Portal</p>
            <p className="text-sm text-slate-400">Synthetic data only</p>
          </div>
        </header>

        <main className="flex-1 overflow-auto p-6 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* ADMIN PORTAL LAYOUT                                                 */
/* ------------------------------------------------------------------ */

export const AdminLayout = () => {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  const handleLogout = () => {
    logout()
    navigate('/admin/login')
  }

  const navItems = [
    { to: '/admin/security', label: 'Security Overview', icon: Shield },
    { to: '/admin/policies', label: 'Policy Management', icon: FileText },
    { to: '/admin/monitoring', label: 'Security Monitoring', icon: BarChart2 },
    { to: '/admin/evaluation', label: 'AI Safety Evaluation', icon: ShieldCheck },
    { to: '/admin/users', label: 'User Management', icon: Users }
  ]

  return (
    <div className="flex min-h-screen bg-slate-50">
      {/* Sidebar */}
      <aside className="flex w-64 shrink-0 flex-col bg-navy-950">
        <div className="border-b border-navy-800 p-5">
          <Logo />
        </div>

        <div className="px-5 pt-4">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-500/15 px-3 py-1 text-xs font-medium text-teal-300">
            <Shield className="h-3.5 w-3.5" aria-hidden="true" />
            Administrator Portal
          </span>
        </div>

        <nav className="flex-1 space-y-1 p-4" aria-label="Administrator portal navigation">
          {navItems.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-teal-500/20 text-teal-300'
                    : 'text-navy-300 hover:bg-navy-800 hover:text-white'
                }`
              }
            >
              <Icon className="h-5 w-5" aria-hidden="true" />
              {label}
            </NavLink>
          ))}
        </nav>

        <div className="border-t border-navy-800 p-4">
          <div className="flex items-center gap-3 px-2 py-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-teal-500 text-sm font-bold text-navy-950">
              {user?.name?.charAt(0) || 'A'}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-white">
                {user?.name || 'Administrator'}
              </p>
              <p className="truncate text-xs text-navy-400">{user?.email}</p>
            </div>
          </div>
          <button
            onClick={handleLogout}
            className="mt-2 flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-navy-300 transition-colors hover:bg-navy-800 hover:text-red-400"
          >
            <LogOut className="h-5 w-5" aria-hidden="true" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-10 border-b border-slate-200 bg-white px-6 py-4">
          <div className="flex items-center justify-between">
            <p className="text-sm text-slate-500">Administrator Portal</p>
            <p className="text-sm text-slate-400">Frontend checks are UI-only — backend enforces security</p>
          </div>
        </header>

        <main className="flex-1 overflow-auto p-6 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* PUBLIC LAYOUT (login / register only)                               */
/* ------------------------------------------------------------------ */

export const PublicLayout = ({ title, subtitle, children }) => {
  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-navy-900 via-navy-950 to-teal-950 p-4">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <div className="mb-2 flex items-center justify-center gap-2">
            <ShieldCheck className="h-8 w-8 text-teal-400" aria-hidden="true" />
            <h1 className="text-3xl font-bold text-white">BankSafe AI</h1>
          </div>
          <p className="mt-1 text-sm text-navy-300">
            Secure Banking Simulator &mdash; Educational Demo
          </p>
        </div>
        <div className="rounded-2xl bg-white p-8 shadow-lift">
          <h2 className="mb-1 text-xl font-bold text-navy-900">{title}</h2>
          {subtitle && <p className="mb-6 text-sm text-slate-500">{subtitle}</p>}
          {children}
        </div>
        <p className="mt-6 text-center text-xs text-navy-400">
          This is an educational simulation. No real banking data or systems are used.
        </p>
      </div>
    </div>
  )
}
