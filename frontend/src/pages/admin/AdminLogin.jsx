// =====================================================================
// BankSafe AI — Admin Login Page
// ---------------------------------------------------------------------
// Separate administrator portal entry point.
// =====================================================================

import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { authApi } from '../../api'
import { Alert, Button, Input, Label, Spinner } from '../../components/ui'
import { Mail, Lock, AlertCircle, Shield } from 'lucide-react'

export const AdminLogin = () => {
  const { login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [isLoading, setIsLoading] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!email.trim() || !password) {
      setError('Email and password are required.')
      return
    }

    setError('')
    setIsLoading(true)

    try {
      const { user } = await authApi.login(email.trim(), password)
      if (user.role !== 'administrator') {
        setError('This account does not have administrator privileges.')
        return
      }
      login(user)
      const from = location.state?.from?.pathname || '/admin/security'
      navigate(from, { replace: true })
    } catch (err) {
      setError(err.message || 'Login failed. Please try again.')
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate>
      <Alert variant="info" icon={Shield}>
        <strong>Administrator Login:</strong> Sign in with an admin account created via{' '}
        <code>npm run create-admin</code>. Frontend checks are UI-only &mdash; Express verifies
        roles from MongoDB.
      </Alert>

      {error && (
        <Alert variant="danger" icon={AlertCircle}>
          {error}
        </Alert>
      )}

      <div>
        <Label htmlFor="admin-email">Administrator Email</Label>
        <div className="relative">
          <Mail className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" aria-hidden="true" />
          <Input
            id="admin-email"
            type="email"
            placeholder="dana.reyes@banksafe.ai"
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
        <Label htmlFor="admin-password">Password</Label>
        <div className="relative">
          <Lock className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" aria-hidden="true" />
          <Input
            id="admin-password"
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
          'Sign In to Admin Portal'
        )}
      </Button>

      <p className="text-center text-sm text-slate-500">
        <Link to="/login" className="font-medium text-navy-600 hover:text-navy-700">
          Customer portal instead?
        </Link>
      </p>
    </form>
  )
}
