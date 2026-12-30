// =====================================================================
// BankSafe AI — REUSABLE UI COMPONENTS
// ---------------------------------------------------------------------
// Small, dependency-free building blocks styled with Tailwind CSS.
// Every page composes these instead of re-writing button/modal/table
// markup, so the look stays consistent across both portals.
// =====================================================================

import { X } from 'lucide-react'

/* ------------------------------ Spinner --------------------------- */

export const Spinner = ({ className = 'h-8 w-8' }) => (
  <div
    className={`animate-spin rounded-full border-2 border-navy-600 border-t-transparent ${className}`}
    role="status"
    aria-label="Loading"
  />
)

/* ------------------------------ Button ---------------------------- */

export const Button = ({
  variant = 'primary',
  size = 'medium',
  className = '',
  children,
  ...rest
}) => {
  const variants = {
    primary:
      'bg-navy-600 text-white hover:bg-navy-700 focus-visible:ring-navy-400',
    secondary:
      'bg-white text-navy-700 border border-slate-300 hover:bg-slate-50 focus-visible:ring-slate-300',
    success:
      'bg-teal-600 text-white hover:bg-teal-700 focus-visible:ring-teal-400',
    danger:
      'bg-red-600 text-white hover:bg-red-700 focus-visible:ring-red-400',
    ghost: 'text-navy-600 hover:bg-navy-50 focus-visible:ring-navy-300'
  }
  const sizes = {
    small: 'px-3 py-1.5 text-sm',
    medium: 'px-4 py-2 text-sm',
    large: 'px-5 py-2.5 text-base'
  }
  return (
    <button
      className={`inline-flex items-center justify-center gap-2 rounded-lg font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-50 ${variants[variant]} ${sizes[size]} ${className}`}
      {...rest}
    >
      {children}
    </button>
  )
}

/* --------------------------- Form fields -------------------------- */

export const Label = ({ className = '', children, ...rest }) => (
  <label className={`mb-1 block text-sm font-medium text-slate-700 ${className}`} {...rest}>
    {children}
  </label>
)

export const Input = ({ className = '', ...rest }) => (
  <input
    className={`w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-navy-900 placeholder-slate-400 outline-none transition focus:border-navy-400 focus:ring-2 focus:ring-navy-200 disabled:bg-slate-100 ${className}`}
    {...rest}
  />
)

export const Textarea = ({ className = '', ...rest }) => (
  <textarea
    className={`w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-navy-900 placeholder-slate-400 outline-none transition focus:border-navy-400 focus:ring-2 focus:ring-navy-200 ${className}`}
    {...rest}
  />
)

export const Select = ({ className = '', children, ...rest }) => (
  <select
    className={`w-full cursor-pointer rounded-lg border border-slate-300 bg-white px-3 py-2 text-navy-900 outline-none transition focus:border-navy-400 focus:ring-2 focus:ring-navy-200 ${className}`}
    {...rest}
  >
    {children}
  </select>
)

/* ------------------------------ Card ------------------------------ */

export const Card = ({ className = '', children, ...rest }) => (
  <div className={`rounded-2xl bg-white shadow-card ${className}`} {...rest}>
    {children}
  </div>
)

/* ------------------------------ Badge ----------------------------- */

export const Badge = ({ variant = 'info', className = '', children }) => {
  const variants = {
    info: 'bg-slate-100 text-slate-700',
    success: 'bg-teal-100 text-teal-800',
    warning: 'bg-amber-100 text-amber-800',
    danger: 'bg-red-100 text-red-700',
    navy: 'bg-navy-100 text-navy-700'
  }
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${variants[variant]} ${className}`}
    >
      {children}
    </span>
  )
}

/* ------------------------------ Alert ---------------------------- */

export const Alert = ({ variant = 'info', icon: Icon, children }) => {
  const variants = {
    info: 'bg-navy-50 text-navy-800 border-navy-100',
    success: 'bg-teal-50 text-teal-800 border-teal-200',
    warning: 'bg-amber-50 text-amber-800 border-amber-200',
    danger: 'bg-red-50 text-red-700 border-red-200'
  }
  return (
    <div
      className={`flex items-start gap-2 rounded-lg border p-3 text-sm ${variants[variant]}`}
      role={variant === 'danger' ? 'alert' : 'status'}
    >
      {Icon && <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />}
      <div>{children}</div>
    </div>
  )
}

/* ----------------------------- StatCard -------------------------- */

export const StatCard = ({ label, value, sub, icon: Icon, accent = 'navy' }) => {
  const accents = {
    navy: 'bg-navy-50 text-navy-600',
    teal: 'bg-teal-50 text-teal-600',
    red: 'bg-red-50 text-red-600',
    amber: 'bg-amber-50 text-amber-600',
    slate: 'bg-slate-100 text-slate-600'
  }
  return (
    <Card className="p-5">
      <div className="flex items-start justify-between">
        <div className="min-w-0">
          <p className="truncate text-sm font-medium text-slate-500">{label}</p>
          <p className="mt-1 text-2xl font-bold text-navy-900">{value}</p>
          {sub && <p className="mt-1 text-xs text-slate-400">{sub}</p>}
        </div>
        {Icon && (
          <div className={`rounded-xl p-3 ${accents[accent]}`}>
            <Icon className="h-6 w-6" aria-hidden="true" />
          </div>
        )}
      </div>
    </Card>
  )
}

/* ------------------------------ Modal ---------------------------- */

export const Modal = ({ open, onClose, title, children, maxWidth = 'max-w-md' }) => {
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop — clicking it closes the modal */}
      <div
        className="fixed inset-0 bg-navy-950/50"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        className={`relative max-h-[90vh] w-full ${maxWidth} overflow-y-auto rounded-2xl bg-white shadow-lift scrollbar-thin`}
        role="dialog"
        aria-modal="true"
      >
        <div className="flex items-start justify-between p-5 pb-0">
          <h3 className="text-lg font-bold text-navy-900">{title}</h3>
          {onClose && (
            <button
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-navy-800"
              aria-label="Close dialog"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          )}
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  )
}

/* ---------------------------- EmptyState ------------------------- */

export const EmptyState = ({ icon: Icon, title, description }) => (
  <div className="flex flex-col items-center justify-center gap-2 py-10 text-center">
    {Icon && <Icon className="h-8 w-8 text-slate-300" aria-hidden="true" />}
    <p className="font-medium text-navy-800">{title}</p>
    {description && <p className="max-w-sm text-sm text-slate-500">{description}</p>}
  </div>
)
