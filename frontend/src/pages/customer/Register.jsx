// =====================================================================
// BankSafe AI — Customer Registration Page
// ---------------------------------------------------------------------
// Form validation, loading and error states.
// =====================================================================

import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { authApi } from '../../api'
import { Alert, Button, Input, Label, Spinner } from '../../components/ui'
import { User, Mail, Lock, AlertCircle } from 'lucide-react'

export const Register = () => {
  const { login } = useAuth()
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState('')
  const [isLoading, setIsLoading] = useState(false)

  const validate = () => {
    if (!name.trim()) return 'Full name is required.'
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      return 'Please enter a valid email address.'
    }
    if (password.length < 8) return 'Password must be at least 8 characters.'
    if (password !== confirmPassword) return 'Passwords do not match.'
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
      const { user } = await authApi.register(name.trim(), email.trim(), password)
      login(user)
      navigate('/dashboard', { replace: true })
    } catch (err) {
      setError(err.message || 'Registration failed. Please try again.')
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      {error && (
        <Alert variant="danger" icon={AlertCircle}>
          {error}
        </Alert>
      )}

      <div>
        <Label htmlFor="reg-name">Full Name</Label>
        <div className="relative">
          <User className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" aria-hidden="true" />
          <Input
            id="reg-name"
            type="text"
            placeholder="Alice Mitchell"
            value={name}
            onChange={(e) => setName(e.target.value)}
            disabled={isLoading}
            required
            autoComplete="name"
            autoFocus
            className="pl-10"
          />
        </div>
      </div>

      <div>
        <Label htmlFor="reg-email">Email Address</Label>
        <div className="relative">
          <Mail className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" aria-hidden="true" />
          <Input
            id="reg-email"
            type="email"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            disabled={isLoading}
            required
            autoComplete="email"
            className="pl-10"
          />
        </div>
      </div>

      <div>
        <Label htmlFor="reg-password">Password</Label>
        <div className="relative">
          <Lock className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" aria-hidden="true" />
          <Input
            id="reg-password"
            type="password"
            placeholder="At least 8 characters"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            disabled={isLoading}
            required
            autoComplete="new-password"
            minLength={8}
            className="pl-10"
          />
        </div>
      </div>

      <div>
        <Label htmlFor="reg-confirm">Confirm Password</Label>
        <div className="relative">
          <Lock className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" aria-hidden="true" />
          <Input
            id="reg-confirm"
            type="password"
            placeholder="Repeat password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            disabled={isLoading}
            required
            autoComplete="new-password"
            className="pl-10"
          />
        </div>
      </div>

      <Button type="submit" className="w-full" size="large" disabled={isLoading}>
        {isLoading ? (
          <>
            <Spinner className="h-4 w-4 border-white" />
            Creating account...
          </>
        ) : (
          'Create Account'
        )}
      </Button>

      <p className="text-center text-sm text-slate-500">
        Already have an account?{' '}
        <Link to="/login" className="font-medium text-navy-600 hover:text-navy-700">
          Sign in
        </Link>
      </p>

      <div className="rounded-lg bg-slate-50 p-3 text-xs text-slate-600">
        <strong>Customer Signup:</strong> Public registration always creates a{' '}
        <code>customer</code> account. Passwords are hashed with Argon2id on the backend.
      </div>
    </form>
  )
}
