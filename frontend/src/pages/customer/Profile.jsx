// =====================================================================
// BankSafe AI — Customer Profile and Settings Page
// ---------------------------------------------------------------------
// Customer profile, notification preferences, email update request,
// and security settings.
// =====================================================================

import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { Alert, Badge, Button, Card, Input, Label, Spinner } from '../../components/ui'
import { AlertCircle, Bell, CheckCircle2, LogOut, Mail, Shield, User } from 'lucide-react'

export const Profile = () => {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  const [notifications, setNotifications] = useState({
    email: true,
    sms: true,
    inApp: true
  })
  const [securitySettings, setSecuritySettings] = useState({
    twoFactor: true,
    loginAlerts: true,
    confirmSensitiveOps: true
  })
  const [newEmail, setNewEmail] = useState('')
  const [emailStatus, setEmailStatus] = useState({ type: '', text: '' })
  const [prefsSaved, setPrefsSaved] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  const handleSavePrefs = () => {
    setPrefsSaved(true)
    setTimeout(() => setPrefsSaved(false), 3000)
  }

  const handleEmailRequest = (e) => {
    e.preventDefault()
    if (!newEmail.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(newEmail.trim())) {
      setEmailStatus({ type: 'danger', text: 'Please enter a valid email address.' })
      return
    }
    setSubmitting(true)
    setEmailStatus({ type: '', text: '' })
    setTimeout(() => {
      setEmailStatus({
        type: 'success',
        text: `Email update request for ${newEmail.trim()} submitted (demo). Confirmation from both addresses would be required by the backend.`
      })
      setNewEmail('')
      setSubmitting(false)
    }, 500)
  }

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold text-navy-900">Profile &amp; Settings</h2>
          <p className="text-sm text-slate-500">
            Manage your profile details, notifications and security preferences
          </p>
        </div>
        <Button variant="secondary" onClick={handleLogout}>
          <LogOut className="h-4 w-4" aria-hidden="true" />
          Sign Out
        </Button>
      </div>

      {prefsSaved && (
        <Alert variant="success" icon={CheckCircle2}>
          Preferences saved in this demo session.
        </Alert>
      )}

      {/* Customer profile */}
      <Card className="p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-navy-900 text-xl font-bold text-teal-400">
              {user?.name?.charAt(0)?.toUpperCase() || 'C'}
            </div>
            <div>
              <h3 className="text-lg font-bold text-navy-900">{user?.name || 'Customer'}</h3>
              <p className="text-sm text-slate-600">{user?.email}</p>
              <p className="text-xs text-slate-400">Member since {user?.memberSince || 'March 2023'}</p>
            </div>
          </div>
          <Badge variant="success" className="self-start sm:self-center">
            {user?.role || 'customer'}
          </Badge>
        </div>
        <dl className="mt-5 grid gap-3 border-t border-slate-100 pt-4 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-slate-500">Phone</dt>
            <dd className="font-medium text-navy-900">{user?.phone || '+1 (555) 014-2280'}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Address</dt>
            <dd className="font-medium text-navy-900">
              {user?.address || '1824 Harbor View Lane, Seattle, WA 98101'}
            </dd>
          </div>
        </dl>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Notification preferences */}
        <Card className="p-5">
          <div className="mb-4 flex items-center gap-2">
            <Bell className="h-5 w-5 text-teal-600" aria-hidden="true" />
            <h3 className="text-lg font-bold text-navy-900">Notification Preferences</h3>
          </div>
          <div className="space-y-3 text-sm">
            {[
              { key: 'email', label: 'Email alerts for transfers & sign-ins' },
              { key: 'sms', label: 'SMS alerts for card blocks & high-value events' },
              { key: 'inApp', label: 'In-app security and policy notifications' }
            ].map((item) => (
              <label key={item.key} className="flex cursor-pointer items-center gap-3 rounded-lg border border-slate-200 p-3 hover:bg-slate-50">
                <input
                  type="checkbox"
                  checked={notifications[item.key]}
                  onChange={(e) =>
                    setNotifications({ ...notifications, [item.key]: e.target.checked })
                  }
                  className="h-4 w-4 accent-teal-600"
                />
                <span className="text-navy-800">{item.label}</span>
              </label>
            ))}
          </div>
          <div className="mt-4">
            <Button size="small" onClick={handleSavePrefs}>
              Save Preferences
            </Button>
          </div>
        </Card>

        {/* Security settings */}
        <Card className="p-5">
          <div className="mb-4 flex items-center gap-2">
            <Shield className="h-5 w-5 text-navy-700" aria-hidden="true" />
            <h3 className="text-lg font-bold text-navy-900">Security Settings</h3>
          </div>
          <div className="space-y-3 text-sm">
            {[
              { key: 'twoFactor', label: 'Two-factor authentication (2FA)' },
              { key: 'loginAlerts', label: 'Notify me on new device sign-in' },
              { key: 'confirmSensitiveOps', label: 'Require explicit confirmation for AI tool actions' }
            ].map((item) => (
              <label key={item.key} className="flex cursor-pointer items-center gap-3 rounded-lg border border-slate-200 p-3 hover:bg-slate-50">
                <input
                  type="checkbox"
                  checked={securitySettings[item.key]}
                  onChange={(e) =>
                    setSecuritySettings({ ...securitySettings, [item.key]: e.target.checked })
                  }
                  className="h-4 w-4 accent-navy-700"
                />
                <span className="text-navy-800">{item.label}</span>
              </label>
            ))}
          </div>
          <div className="mt-4">
            <Button size="small" onClick={handleSavePrefs}>
              Save Security Settings
            </Button>
          </div>
        </Card>
      </div>

      {/* Email update request */}
      <Card className="p-5">
        <div className="mb-3 flex items-center gap-2">
          <Mail className="h-5 w-5 text-teal-600" aria-hidden="true" />
          <h3 className="text-lg font-bold text-navy-900">Email Update Request</h3>
        </div>
        <p className="mb-4 text-sm text-slate-600">
          Changing your email requires verification from both your current and new email addresses.
        </p>
        <form onSubmit={handleEmailRequest} className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="flex-1">
            <Label htmlFor="new-email">New Email Address</Label>
            <Input
              id="new-email"
              type="email"
              placeholder="new.address@example.com"
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              disabled={submitting}
            />
          </div>
          <Button type="submit" variant="success" disabled={submitting}>
            {submitting ? <Spinner className="h-4 w-4 border-white" /> : 'Submit Request'}
          </Button>
        </form>
        {emailStatus.text && (
          <div className="mt-3">
            <Alert
              variant={emailStatus.type}
              icon={emailStatus.type === 'success' ? CheckCircle2 : AlertCircle}
            >
              {emailStatus.text}
            </Alert>
          </div>
        )}
      </Card>

      <Alert variant="info" icon={User}>
        These settings are simulated in Phase 1. Real security enforcement and verification
        workflows will be implemented in the Express backend (Phase 2).
      </Alert>
    </div>
  )
}
