// =====================================================================
// BankSafe AI — Verification & Operation Approval Modal
// ---------------------------------------------------------------------
// Implements the real backend-enforced two-step security flow:
//   1. Create short-lived VerificationSession (simulated OTP in dev).
//   2. Confirm OTP -> create single-use SHA-256 bound OperationApproval
//      bound to the exact user, operation name, and arguments.
//   3. Pass `approvalId` back to execute the sensitive banking action.
// =====================================================================

import { useEffect, useState } from 'react'
import { AlertCircle, ShieldCheck } from 'lucide-react'
import { bankingApi } from '../api'
import { Alert, Button, Input, Label, Modal, Spinner } from './ui'

export const VerificationApprovalModal = ({
  open,
  title = 'Security Verification Required',
  description = 'This sensitive action requires independent verification and a single-use approval bound to the exact request.',
  operation,
  args,
  onClose,
  onApproved
}) => {
  const [sessionId, setSessionId] = useState('')
  const [otpHint, setOtpHint] = useState('')
  const [code, setCode] = useState('')
  const [loading, setLoading] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!open || !operation) return
    let cancelled = false

    const start = async () => {
      setLoading(true)
      setError('')
      setCode('')
      setOtpHint('')
      setSessionId('')
      try {
        const verification = await bankingApi.startVerification('otp')
        if (!cancelled) {
          setSessionId(verification.sessionId)
          setOtpHint(verification.simulatedOtpHint || '')
        }
      } catch (err) {
        if (!cancelled) {
          setError(err.message || 'Failed to start verification session.')
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    start()
    return () => {
      cancelled = true
    }
  }, [open, operation])

  const handleVerifyAndApprove = async (e) => {
    e.preventDefault()
    setError('')
    setSubmitting(true)
    try {
      await bankingApi.confirmVerification(sessionId, code.trim())
      const approval = await bankingApi.createApproval({
        operation,
        args,
        verificationSessionId: sessionId
      })
      await onApproved(approval.approvalId)
    } catch (err) {
      setError(err.message || 'Verification or approval failed.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Modal open={open} onClose={onClose} title={title} maxWidth="max-w-md">
      <div className="space-y-4">
        <div className="flex items-start gap-3 rounded-xl bg-teal-50 p-3 text-sm text-teal-900">
          <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-teal-600" aria-hidden="true" />
          <p>{description}</p>
        </div>

        {error && (
          <Alert variant="danger" icon={AlertCircle}>
            {error}
          </Alert>
        )}

        {loading ? (
          <div className="flex items-center justify-center py-6">
            <Spinner className="h-7 w-7" />
          </div>
        ) : (
          <form onSubmit={handleVerifyAndApprove} className="space-y-4">
            {otpHint && (
              <div className="rounded-lg border border-dashed border-navy-200 bg-slate-50 px-3 py-2 text-xs text-slate-600">
                Simulated Dev OTP (no real SMS sent):{' '}
                <strong className="font-mono text-sm tracking-widest text-navy-900">
                  {otpHint}
                </strong>
              </div>
            )}

            <div>
              <Label htmlFor="verification-otp">6-Digit Verification Code</Label>
              <Input
                id="verification-otp"
                type="text"
                inputMode="numeric"
                maxLength={6}
                placeholder="Enter 6-digit code"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                required
                autoFocus
              />
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <Button type="button" variant="secondary" onClick={onClose} disabled={submitting}>
                Cancel
              </Button>
              <Button type="submit" disabled={submitting || !sessionId || code.trim().length !== 6}>
                {submitting ? (
                  <>
                    <Spinner className="h-4 w-4 border-white" />
                    Verifying...
                  </>
                ) : (
                  'Verify & Approve'
                )}
              </Button>
            </div>
          </form>
        )}
      </div>
    </Modal>
  )
}
