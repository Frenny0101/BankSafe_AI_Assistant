// BankSafe AI — Admin Login Page
// Separate admin portal entry point.

import { useState } from 'react'
import { Navigate, useLocation, Link } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { authApi } from '../../api'
import { PublicLayout } from '../../components/Layouts'
import { Button, Input, Label } from '../../components/ui'

export const AdminLogin = () => {
  const { login, isAuthenticated } = useAuth()
  const location = useLocation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [isLoading, setIsLoading] = useState(false)

  if (isAuthenticated) {
    return <Navigate to="/admin/security" replace />
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setIsLoading(true)

    try {
      const { user, token } = await authApi.login(email, password)
      login(user, token)
      const from = location.state?.from?.pathname || '/admin/security'
      window.location.href = from
    } catch (err) {
      setError(err.message || 'Login failed. Please try again.')
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <PublicLayout title="Administrator Portal">
      <div className="mb-6 p-4 rounded-lg bg-teal-50 border border-teal-100">
        <p className="text-sm text-teal-800">
          <strong>Admin Demo:</strong> Use an email containing <code>@banksafe.ai</code> to access the administrator portal.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6" noValidate>
        {error && (
          <div className="p-3 rounded-lg bg-red-50 text-red-700 text-sm" role="alert">
            {error}
          </div>
        )}

        <div>
          <Label htmlFor="email">Email Address</Label>
          <Input
            id="email"
            type="email"
            placeholder="admin@banksafe.ai"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            disabled={isLoading}
            required
            autoComplete="email"
            autoFocus
          />
        </div>

        <div>
          <Label htmlFor="password">Password</Label>
          <Input
            id="password"
            type="password"
            placeholder="••••••••"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            disabled={isLoading}
            required
            autoComplete="current-password"
          />
        </div>

        <Button type="submit" className="w-full" size="large" disabled={isLoading}>
          {isLoading ? 'Signing in...' : 'Sign In'}
        </Button>

        <p className="text-center text-sm text-slate-500">
          <Link to="/login" className="text-navy-600 hover:text-navy-700 font-medium">
            Customer portal instead?
          </Link>
        </p>
      </form>
    </PublicLayout>
  )
}
