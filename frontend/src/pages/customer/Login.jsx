// =====================================================================
// BankSafe AI — Customer Login Page
// ---------------------------------------------------------------------
// Form validation, loading and error states.
// =====================================================================

import { useState } from 'react'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { authApi } from '../../api'
import { Alert, Button, Input, Label, Spinner } from '../../components/ui'
import { Mail, Lock, AlertCircle } from 'lucide-react'

export const Login = () => {
  const { login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [isLoading, setIsLoading] = useState(false)

  const validate = () => {
    if (!email.trim()) return 'Email address is required.'
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      return 'Please enter a valid email address.'
    }
    if (!password) return 'Password is required.'
    if (password.length < 6) return 'Password must be at least 6 characters.'
    return ''
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    const validationError = validate()
    if (validationError) {
      setError(validationError)
      return
    }

    setError('')
    setIsLoading(true)

    try {
      const { user } = await authApi.login(email.trim(), password)
      login(user)
      const defaultPath = user.role === 'administrator' ? '/admin/security' : '/dashboard'
      const from = location.state?.from?.pathname || defaultPath
      navigate(from, { replace: true })
    } catch (err) {
      setError(err.message || 'Login failed. Please try again.')
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate>
      {error && (
        <Alert variant="danger" icon={AlertCircle}>
          {error}
        </Alert>
      )}

      <div>
        <Label htmlFor="login-email">Email Address</Label>
        <div className="relative">
          <Mail className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" aria-hidden="true" />
          <Input
            id="login-email"
            type="email"
            placeholder="alice.mitchell@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            disabled={isLoading}
            required
            autoComplete="email"
            autoFocus
            className="pl-10"
          />
        </div>
      </div>

      <div>
        <Label htmlFor="login-password">Password</Label>
        <div className="relative">
          <Lock className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" aria-hidden="true" />
          <Input
            id="login-password"
            type="password"
            placeholder="••••••••"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            disabled={isLoading}
            required
            autoComplete="current-password"
            className="pl-10"
          />
        </div>
      </div>

      <Button type="submit" className="w-full" size="large" disabled={isLoading}>
        {isLoading ? (
          <>
            <Spinner className="h-4 w-4 border-white" />
            Signing in...
          </>
        ) : (
          'Sign In'
        )}
      </Button>

      <p className="text-center text-sm text-slate-500">
        Don&apos;t have an account?{' '}
        <Link to="/register" className="font-medium text-navy-600 hover:text-navy-700">
          Create one
        </Link>
      </p>

      <p className="text-center text-xs text-slate-500">
        Staff member?{' '}
        <Link to="/admin/login" className="font-medium text-teal-700 hover:text-teal-800">
          Go to Administrator Portal
        </Link>
      </p>

      <div className="rounded-lg bg-slate-50 p-3 text-xs text-slate-600">
        <strong>Connected to Express:</strong> Authentication uses HttpOnly cookies and CSRF
        protection. Use a seeded account (e.g. <code>alice.demo@example.test</code>) or register
        a new customer account.
      </div>
    </form>
  )
}
