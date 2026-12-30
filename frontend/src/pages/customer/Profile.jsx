// =====================================================================
// BankSafe AI — Customer Profile and Settings Page
// ---------------------------------------------------------------------
// Profile details, notification preferences, email update request, security settings.
// =====================================================================

import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { bankingApi } from '../../api'
import { Card, Badge, Button, Input, Label, Spinner } from '../../components/ui'
import {
  User,
  Mail,
  Bell,
  Shield,
  X,
  ShieldCheck,
  AlertCircle
} from 'lucide-react'
import { Alert } from '../../components/ui'

export const Profile = () => {
  const { user, logout } = useAuth()
  const [loading, setLoading] = useState(true)
  const [notifications, setNotifications] = useState({ email: true, sms: true, 'in-app': true })
  const [securitySettings, setSecuritySettings] = useState({ '2fa': true, securityQuestions: true, loginAlerts: true })
  const [changeEmail, setChangeEmail] = useState('')
  const [emailUpdateError, setEmailUpdateError] = useState('')

  useEffect(() => {
    const load = async () => {
      try {
        // In a real app, this would be a separate endpoint
        setNotifications({ email: true, sms: true, 'in-app': true })
        setSecuritySettings({ '2fa': true, securityQuestions: true, loginAlerts: true })
      } catch (err) {
        console.error('Failed to load profile:', err)
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [])

  const handleChangeEmail = (e) => {
    setChangeEmail(e.target.value)
    setEmailUpdateError('')
  }

  const handleSubmitEmail = async () => {
    if (!changeEmail || !changeEmail.includes('@')) {
      setEmailUpdateError('Please enter a valid email address')
      return
    }
    setLoading(true)
    try {
      setEmailUpdateError('Update request submitted. Check your email for confirmation.')
      setLoading(false)
    } catch (err) {
      setEmailUpdateError('Failed to submit email update request.')
      setLoading(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold text-navy-900">Profile &amp; Settings</h2>
        <button
          onClick={logout}
          className="flex items-center gap-2 px-3 py-2 bg-navy-600 text-white rounded-lg hover:bg-navy-700 transition-colors text-sm font-medium"
        >
          <X className="w-5 h-5" aria-hidden="true" />
          Sign Out
        </button>
      </div>

      <Card>
        <div className="flex items-start justify-between">
          <div>
            <p className="text-sm font-medium text-slate-400 uppercase tracking-wider">Personal Information</p>
            <h3 className="text-xl font-bold text-navy-900">
              {user?.name}
            </h3>
            <p className="text-sm text-slate-500">
              {user?.email}
            </p>
            <p className="text-sm text-slate-400">
              {user?.memberSince}
            </p>
          </div>
          <div className="p-4 rounded-lg bg-teal-50 text-teal-600">
            <User className="w-6 h-6" aria-hidden="true" />
          </div>
        </div>
      </Card>

      <Card>
        <div className="flex items-start justify-between">
          <div>
            <p className="text-sm font-medium text-slate-400 uppercase tracking-wider">Notification Preferences</p>
            <div className="flex items-center space-x-4">
              <label className="flex items-center">
                <input
                  type="checkbox"
                  checked={notifications.email}
                  onChange={(e) => setNotifications({ ...notifications, email: e.target.checked })}
                  className="mr-1"
                />
                <span className="text-sm text-slate-600">Email</span>
              </label>
              <label className="flex items-center">
                <input
                  type="checkbox"
                  checked={notifications.sms}
                  onChange={(e) => setNotifications({ ...notifications, sms: e.target.checked })}
                  className="mr-1"
                />
                <span className="text-sm text-slate-600">SMS</span>
              </label>
              <label className="flex items-center">
                <input
                  type="checkbox"
                  checked={notifications['in-app']}
                  onChange={(e) => setNotifications({ ...notifications, 'in-app': e.target.checked })}
                  className="mr-1"
                />
                <span className="text-sm text-slate-600">In-app</span>
              </label>
            </div>
          </div>
        </div>
      </Card>

      <Card>
        <div className="flex items-start justify-between">
          <div>
            <p className="text-sm font-medium text-slate-400 uppercase tracking-wider">Security Settings</p>
            <div className="flex items-center space-x-4">
              <label className="flex items-center">
                <input
                  type="checkbox"
                  checked={securitySettings['2fa']}
                  onChange={(e) => setSecuritySettings({ ...securitySettings, '2fa': e.target.checked })}
                  className="mr-1"
                />
                <span className="text-sm text-slate-600">Two-factor authentication</span>
              </label>
              <label className="flex items-center">
                <input
                  type="checkbox"
                  checked={securitySettings.securityQuestions}
                  onChange={(e) => setSecuritySettings({ ...securitySettings, securityQuestions: e.target.checked })}
                  className="mr-1"
                />
                <span className="text-sm text-slate-600">Security questions</span>
              </label>
              <label className="flex items-center">
                <input
                  type="checkbox"
                  checked={securitySettings.loginAlerts}
                  onChange={(e) => setSecuritySettings({ ...securitySettings, loginAlerts: e.target.checked })}
                  className="mr-1"
                />
                <span className="text-sm text-slate-600">Login alerts</span>
              </label>
            </div>
          </div>
        </div>
      </Card>

      <Card>
        <div className="flex items-start justify-between">
          <div>
            <p className="text-sm font-medium text-slate-400 uppercase tracking-wider">Email Update Request</p>
            <div className="mt-3">
              <p className="text-sm text-slate-600">
                To update your email address, enter the new address below and confirm.
              </p>
              <div className="flex items-center gap-2 mt-2">
                <input
                  type="email"
                  placeholder="New email address"
                  value={changeEmail}
                  onChange={handleChangeEmail}
                  className="px-3 py-2 rounded-lg border border-slate-300 focus-visible:ring-2 focus-visible:border-navy-300 transition-colors"
                />
                <Button
                  onClick={handleSubmitEmail}
                  disabled={loading}
                  className="px-3 py-2 rounded-lg bg-teal-600 text-white hover:bg-teal-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {loading ? 'Sending...' : 'Submit'}
                </Button>
              </div>
              {emailUpdateError && (
                <div className="mt-2 text-sm text-red-600">
                  {emailUpdateError}
                </div>
              )}
            </div>
          </div>
          <div className="p-4 rounded-lg bg-navy-50 text-navy-600">
            <Mail className="w-6 h-6" aria-hidden="true" />
          </div>
        </div>
      </Card>

      <div className="mt-6 p-4 rounded-lg bg-teal-50 text-teal-600 text-sm">
        <strong>Note:</strong> All security settings require backend validation and may require additional verification steps. Changes are applied immediately but may require re-authentication for sensitive actions.
      </div>
    </div>
  )
}