// =====================================================================
// BankSafe AI — PORTAL LAYOUTS
// ---------------------------------------------------------------------
// Responsive layouts with collapsible mobile sidebar drawers:
//   • CustomerLayout — navy sidebar + topbar + <Outlet />
//   • AdminLayout    — dark navy sidebar + topbar + <Outlet />
//   • PublicLayout   — centered card for login / register screens
// =====================================================================

import { useState } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import {
  ArrowLeftRight,
  BarChart2,
  CreditCard,
  FileText,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Shield,
  ShieldCheck,
  User,
  Users,
  X
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useCurrency } from '../context/CurrencyContext'

const Logo = () => (
  <div className="flex items-center gap-2.5">
    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-500/20">
      <ShieldCheck className="h-5 w-5 text-teal-400" aria-hidden="true" />
    </div>
    <div>
      <p className="text-base font-bold leading-tight text-white">BankSafe AI</p>
      <p className="text-[10px] uppercase tracking-wider text-navy-300">
        Secure Banking Simulator
      </p>
    </div>
  </div>
)

const SidebarShell = ({
  navItems,
  portalBadge,
  sidebarBg,
  user,
  onLogout,
  mobileOpen,
  onCloseMobile
}) => {
  const content = (
    <div className={`flex h-full w-64 shrink-0 flex-col ${sidebarBg}`}>
      <div className="flex items-center justify-between border-b border-navy-800 p-5">
        <Logo />
        <button
          onClick={onCloseMobile}
          className="rounded-lg p-1.5 text-navy-300 hover:bg-navy-800 hover:text-white lg:hidden"
          aria-label="Close menu"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      {portalBadge && <div className="px-5 pt-4">{portalBadge}</div>}

      <nav className="flex-1 space-y-1 p-4" aria-label="Portal navigation">
        {navItems.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            onClick={onCloseMobile}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                isActive
                  ? 'bg-teal-500/20 text-teal-300'
                  : 'text-navy-300 hover:bg-navy-800 hover:text-white'
              }`
            }
          >
            <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
            {label}
          </NavLink>
        ))}
      </nav>

      <div className="border-t border-navy-800 p-4">
        <div className="flex items-center gap-3 px-2 py-2">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-teal-500 text-sm font-bold text-navy-950">
            {user?.name?.charAt(0)?.toUpperCase() || 'U'}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-white">
              {user?.name || 'User'}
            </p>
            <p className="truncate text-xs text-navy-400">{user?.email}</p>
          </div>
        </div>
        <button
          onClick={onLogout}
          className="mt-2 flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-navy-300 transition-colors hover:bg-navy-800 hover:text-red-400"
        >
          <LogOut className="h-5 w-5 shrink-0" aria-hidden="true" />
          Sign Out
        </button>
      </div>
    </div>
  )

  return (
    <>
      {/* Desktop sidebar */}
      <aside className="hidden lg:flex">{content}</aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-navy-950/60"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 flex h-full">{content}</aside>
        </div>
      )}
    </>
  )
}

/* ------------------------------------------------------------------ */
/* CUSTOMER PORTAL LAYOUT                                              */
/* ------------------------------------------------------------------ */

export const CustomerLayout = () => {
  const { user, logout } = useAuth()
  const { currency, setCurrency, currencies } = useCurrency()
  const navigate = useNavigate()
  const [mobileOpen, setMobileOpen] = useState(false)

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  const navItems = [
    { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/transactions', label: 'Transactions', icon: ArrowLeftRight },
    { to: '/cards', label: 'Cards', icon: CreditCard },
    { to: '/ai-assistant', label: 'AI Assistant', icon: MessageSquare },
    { to: '/profile', label: 'Profile & Settings', icon: User }
  ]

  return (
    <div className="flex min-h-screen bg-slate-50">
      <SidebarShell
        navItems={navItems}
        sidebarBg="bg-navy-900"
        user={user}
        onLogout={handleLogout}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-10 border-b border-slate-200 bg-white px-4 py-3.5 sm:px-6">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <button
                onClick={() => setMobileOpen(true)}
                className="rounded-lg p-2 text-navy-700 hover:bg-slate-100 lg:hidden"
                aria-label="Open menu"
              >
                <Menu className="h-5 w-5" aria-hidden="true" />
              </button>
              <p className="text-sm font-medium text-navy-800">Customer Portal</p>
            </div>
            <div className="flex items-center gap-2.5">
              <label htmlFor="display-currency" className="sr-only">
                Display Currency
              </label>
              <select
                id="display-currency"
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                title="Change display currency (simulated FX rates)"
                className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-navy-800 focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
              >
                {currencies.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.code} ({c.symbol})
                  </option>
                ))}
              </select>
              <NavLink
                to="/profile"
                className="hidden items-center gap-2 rounded-full border border-slate-200 bg-white py-1 pl-1 pr-3 text-xs font-medium text-navy-800 transition-colors hover:border-teal-300 hover:bg-teal-50/40 sm:inline-flex"
              >
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-navy-900 text-[11px] font-bold text-white">
                  {user?.name?.charAt(0)?.toUpperCase() || 'U'}
                </span>
                <span>{user?.name?.split(' ')[0] || 'Account'}</span>
              </NavLink>
            </div>
          </div>
        </header>

        <main className="flex-1 overflow-auto p-4 sm:p-6 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* ADMINISTRATOR PORTAL LAYOUT                                         */
/* ------------------------------------------------------------------ */

export const AdminLayout = () => {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [mobileOpen, setMobileOpen] = useState(false)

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
      <SidebarShell
        navItems={navItems}
        portalBadge={
          <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-500/15 px-3 py-1 text-xs font-medium text-teal-300">
            <Shield className="h-3.5 w-3.5" aria-hidden="true" />
            Administrator Portal
          </span>
        }
        sidebarBg="bg-navy-950"
        user={user}
        onLogout={handleLogout}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-10 border-b border-slate-200 bg-white px-4 py-3.5 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-3">
              <button
                onClick={() => setMobileOpen(true)}
                className="rounded-lg p-2 text-navy-700 hover:bg-slate-100 lg:hidden"
                aria-label="Open menu"
              >
                <Menu className="h-5 w-5" aria-hidden="true" />
              </button>
              <p className="text-sm font-medium text-navy-800">Administrator Portal</p>
            </div>
            <p className="text-xs text-slate-500">
              UI-only role checks &mdash; real authorization is enforced by the backend
            </p>
          </div>
        </header>

        <main className="flex-1 overflow-auto p-4 sm:p-6 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* PUBLIC LAYOUT (login / register only)                               */
/* ------------------------------------------------------------------ */

export const PublicLayout = ({ title, subtitle, children }) => (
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
      <div className="rounded-2xl bg-white p-6 shadow-lift sm:p-8">
        <h2 className="mb-1 text-xl font-bold text-navy-900">{title}</h2>
        {subtitle && <p className="mb-6 text-sm text-slate-500">{subtitle}</p>}
        {children}
      </div>
      <p className="mt-6 text-center text-xs text-navy-400">
        Educational simulation only. Never connect to real banking systems or accounts.
      </p>
    </div>
  </div>
)
