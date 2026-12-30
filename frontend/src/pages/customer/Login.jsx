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
  const { login, isAuthenticated } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [isLoading, setIsLoading] = useState(false)

  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setIsLoading(true)

    try {
      const { user, token } = await authApi.login(email, password)
      login(user, token)
      const from = location.state?.from?.pathname || '/dashboard'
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
        <Label htmlFor="email">Email Address</Label>
        <div className="relative">
          <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400" aria-hidden="true" />
          <Input
            id="email"
            type="email"
            placeholder="you@example.com"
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
        <Label htmlFor="password">Password</Label>
        <div className="relative">
          <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400" aria-hidden="true" />
          <Input
            id="password"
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
        {isLoading ? <Spinner className="h-5 w-5" /> : 'Sign In'}
      </Button>

      <p className="text-center text-sm text-slate-500">
        Don't have an account?{' '}
        <Link to="/register" className="font-medium text-navy-600 hover:text-navy-700">
          Create one
        </Link>
      </p>

      <div className="rounded-lg bg-slate-50 p-3 text-xs text-slate-600">
        <strong>Demo:</strong> Use any email/password. Emails containing{' '}
        <code>@banksafe.ai</code> log in as administrator.
      </div>
    </form>
  )
}