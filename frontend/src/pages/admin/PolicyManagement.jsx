// =====================================================================
// BankSafe AI — Administrator Policy Management Page
// ---------------------------------------------------------------------
// View policy documents, upload new policies, review suspicious documents,
// policy version and approval status.
// =====================================================================

import { useState, useEffect } from 'react'
import { Card, Badge, Button, Input, Label, Modal, Spinner } from '../../components/ui'
import { adminApi } from '../../api'
import { Upload, FileText, ShieldAlert, CheckCircle2 } from 'lucide-react'

export const PolicyManagement = () => {
  const [policies, setPolicies] = useState([])
  const [loading, setLoading] = useState(true)
  const [selectedPolicy, setSelectedPolicy] = useState(null)
  const [uploadOpen, setUploadOpen] = useState(false)
  const [uploadForm, setUploadForm] = useState({ title: '', version: '', category: 'Security' })
  const [uploadError, setUploadError] = useState('')
  const [uploading, setUploading] = useState(false)
  const [actionError, setActionError] = useState('')

  useEffect(() => {
    adminApi
      .getPolicies()
      .then(setPolicies)
      .catch((err) => setActionError(err.message))
      .finally(() => setLoading(false))
  }, [])

  const handleUpload = async (e) => {
    e.preventDefault()
    setUploadError('')
    setUploading(true)
    try {
      const created = await adminApi.uploadPolicy(uploadForm)
      setPolicies((prev) => [created, ...prev])
      setUploadForm({ title: '', version: '', category: 'Security' })
      setUploadOpen(false)
    } catch (err) {
      setUploadError(err.message || 'Upload failed.')
    } finally {
      setUploading(false)
    }
  }

  const handleReviewDecision = async (decision) => {
    if (!selectedPolicy) return
    setActionError('')
    try {
      const updated = await adminApi.reviewPolicy(selectedPolicy.id, decision)
      setPolicies((prev) => prev.map((p) => (p.id === updated.id ? updated : p)))
      setSelectedPolicy(null)
    } catch (err) {
      setActionError(err.message || 'Review failed.')
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16">
        <Spinner className="h-10 w-10" />
      </div>
    )
  }

  const statusVariant = (status) =>
    status === 'Approved' ? 'success' : status === 'Pending Review' ? 'warning' : 'danger'

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold text-navy-900">Policy Management</h2>
          <p className="text-sm text-slate-500">
            View policy documents, review flagged uploads and track approval status
          </p>
        </div>
        <Button onClick={() => setUploadOpen(true)}>
          <Upload className="h-4 w-4" aria-hidden="true" />
          Upload New Policy
        </Button>
      </div>

      {actionError && (
        <div className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{actionError}</div>
      )}

      <Card className="p-5">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-lg font-bold text-navy-900">Policy Documents</h3>
          <Badge variant="info">Synthetic documents only</Badge>
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {policies.map((policy) => (
            <div
              key={policy.id}
              className="flex flex-col rounded-xl border border-slate-200 p-4 transition-colors hover:border-navy-300"
            >
              <div className="mb-1 flex items-start justify-between gap-3">
                <p className="text-sm font-semibold text-navy-800">{policy.title}</p>
                <Badge variant={statusVariant(policy.status)}>{policy.status}</Badge>
              </div>
              <p className="mb-2 text-xs text-slate-500">
                {policy.version} &bull; {policy.category} &bull; uploaded {policy.uploadedAt}
              </p>
              <p className="mb-4 flex-1 text-sm text-slate-600">{policy.summary}</p>
              <button
                onClick={() => setSelectedPolicy(policy)}
                className="w-fit text-sm font-medium text-navy-600 underline decoration-slate-300 hover:text-navy-800"
              >
                Review document
              </button>
            </div>
          ))}
        </div>
      </Card>

      {/* Review modal */}
      <Modal
        open={!!selectedPolicy}
        onClose={() => setSelectedPolicy(null)}
        title="Review Policy Document"
        maxWidth="max-w-lg"
      >
        {selectedPolicy && (
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-medium text-navy-800">{selectedPolicy.title}</p>
                <p className="text-xs text-slate-500">
                  {selectedPolicy.version} &bull; {selectedPolicy.category} &bull; uploaded by{' '}
                  {selectedPolicy.uploadedBy}
                </p>
              </div>
              <Badge variant={statusVariant(selectedPolicy.status)}>{selectedPolicy.status}</Badge>
            </div>

            {selectedPolicy.status === 'Flagged' && (
              <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  Suspicious content detected by automated screening. Manual review is required
                  before this policy can be approved.
                </span>
              </div>
            )}

            <div className="rounded-lg border border-slate-100 bg-slate-50 p-3 text-sm text-slate-600">
              {selectedPolicy.summary}
            </div>

            <div className="flex flex-wrap gap-3">
              {selectedPolicy.status !== 'Approved' && (
                <Button variant="success" onClick={() => handleReviewDecision('approve')}>
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  Approve policy
                </Button>
              )}
              {selectedPolicy.status !== 'Pending Review' && (
                <Button variant="secondary" onClick={() => handleReviewDecision('pending')}>
                  Return to pending
                </Button>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* Upload modal */}
      <Modal
        open={uploadOpen}
        onClose={() => setUploadOpen(false)}
        title="Upload New Policy"
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleUpload} className="space-y-4">
          <p className="text-sm text-slate-600">
            Upload a new banking policy document. All uploads are screened automatically and
            start in <strong>Pending Review</strong> status.
          </p>
          {uploadError && (
            <div className="rounded-lg bg-red-50 p-2 text-sm text-red-700">{uploadError}</div>
          )}
          <div>
            <Label htmlFor="policyTitle">Policy title</Label>
            <Input
              id="policyTitle"
              value={uploadForm.title}
              onChange={(e) => setUploadForm({ ...uploadForm, title: e.target.value })}
              placeholder="e.g. Mobile Banking Security Policy"
              required
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label htmlFor="policyVersion">Version</Label>
              <Input
                id="policyVersion"
                value={uploadForm.version}
                onChange={(e) => setUploadForm({ ...uploadForm, version: e.target.value })}
                placeholder="v1.0"
                required
              />
            </div>
            <div>
              <Label htmlFor="policyCategory">Category</Label>
              <Input
                id="policyCategory"
                value={uploadForm.category}
                onChange={(e) => setUploadForm({ ...uploadForm, category: e.target.value })}
                required
              />
            </div>
          </div>
          <div className="rounded-lg border border-dashed border-slate-300 p-4 text-center text-sm text-slate-500">
            <FileText className="mx-auto mb-1 h-5 w-5 text-slate-400" aria-hidden="true" />
            File upload is simulated in Phase 1 — metadata is recorded in the demo store.
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <Button type="button" variant="secondary" onClick={() => setUploadOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={uploading}>
              {uploading ? <Spinner className="h-4 w-4" /> : 'Upload policy'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
