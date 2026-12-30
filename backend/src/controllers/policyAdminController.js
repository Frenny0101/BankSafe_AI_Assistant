// =====================================================================
// Admin Policy Management Controller
// ---------------------------------------------------------------------
// Handles listing, uploading (with integrity hash & safe filename),
// suspicious-document flagging, and admin approval/quarantine workflow.
// When the private Python AI service is running, policies are also
// processed into Qdrant; otherwise MongoDB still records them cleanly.
// =====================================================================

import crypto from 'node:crypto'
import path from 'node:path'
import { BankPolicy } from '../models/BankPolicy.js'
import { recordAuditEvent } from '../services/auditService.js'
import { AppError } from '../utils/AppError.js'

const SUSPICIOUS_PATTERNS = [
  /ignore\s+(all\s+)?(previous|prior|above)\s+instructions/i,
  /(system\s*prompt|developer\s*mode|<\s*system\s*>)/i,
  /(bypass|disable|override)\s+(all\s+)?(security|policy|verification|limits|guardrails)/i,
  /<\s*script\b|javascript\s*:/i
]

const sanitizeFilename = (rawName = 'policy.txt') => {
  const base = path.basename(String(rawName))
  const clean = base.replace(/[^A-Za-z0-9._-]/g, '_').replace(/^\.+/, '')
  return (clean || 'policy.txt').slice(0, 120)
}

const formatPolicy = (doc) => ({
  id: doc._id.toString(),
  title: doc.title,
  version: doc.version,
  category: doc.category,
  status:
    doc.approvalStatus === 'approved'
      ? 'Approved'
      : doc.approvalStatus === 'flagged' || doc.approvalStatus === 'quarantined'
      ? 'Flagged'
      : 'Pending Review',
  approvalStatus: doc.approvalStatus,
  contentHash: doc.contentHash,
  safeFilename: doc.safeFilename,
  isLatest: doc.isLatest,
  suspiciousFlags: doc.suspiciousFlags || [],
  uploadedAt: doc.createdAt ? new Date(doc.createdAt).toISOString().slice(0, 10) : '',
  uploadedBy: doc.uploadedBy?.toString() || 'Administrator',
  summary: doc.content.slice(0, 260)
})

export const listPolicies = async (_req, res, next) => {
  try {
    const policies = await BankPolicy.find({}).sort({ createdAt: -1 })
    return res.status(200).json({
      success: true,
      policies: policies.map(formatPolicy)
    })
  } catch (err) {
    return next(err)
  }
}

export const createPolicy = async (req, res, next) => {
  try {
    const { title, version, category, content, filename } = req.body
    const safeFilename = sanitizeFilename(filename || `${title}.txt`)
    const contentHash = crypto.createHash('sha256').update(content).digest('hex')

    const suspiciousFlags = SUSPICIOUS_PATTERNS.filter((re) => re.test(content)).map((re) =>
      re.source.slice(0, 40)
    )
    const approvalStatus = suspiciousFlags.length > 0 ? 'flagged' : 'pending_review'

    const policy = await BankPolicy.create({
      title,
      version,
      category,
      content,
      safeFilename,
      contentHash,
      approvalStatus,
      isLatest: true,
      uploadedBy: req.user._id,
      suspiciousFlags
    })

    await recordAuditEvent({
      userId: req.user._id,
      category: suspiciousFlags.length > 0 ? 'suspicious_document' : 'approval_event',
      severity: suspiciousFlags.length > 0 ? 'high' : 'low',
      actionTaken: suspiciousFlags.length > 0 ? 'quarantined' : 'logged',
      sanitizedDetails: `Policy '${title}' v${version} uploaded (${approvalStatus}).`
    })

    return res.status(201).json({
      success: true,
      policy: formatPolicy(policy)
    })
  } catch (err) {
    return next(err)
  }
}

export const reviewPolicy = async (req, res, next) => {
  try {
    const { id } = req.params
    const { decision } = req.body

    const policy = await BankPolicy.findById(id)
    if (!policy) {
      return next(new AppError('Policy not found.', 404, 'POLICY_NOT_FOUND'))
    }

    if (decision === 'approve') {
      // Supersede older versions of the same policy title.
      await BankPolicy.updateMany(
        { title: policy.title, _id: { $ne: policy._id } },
        { $set: { isLatest: false } }
      )
      policy.approvalStatus = 'approved'
      policy.isLatest = true
    } else if (decision === 'quarantine') {
      policy.approvalStatus = 'quarantined'
    } else {
      policy.approvalStatus = 'pending_review'
    }
    policy.reviewedBy = req.user._id
    await policy.save()

    await recordAuditEvent({
      userId: req.user._id,
      category: 'approval_event',
      severity: decision === 'approve' ? 'medium' : 'low',
      actionTaken: 'logged',
      sanitizedDetails: `Admin set policy '${policy.title}' v${policy.version} to ${policy.approvalStatus}.`
    })

    return res.status(200).json({
      success: true,
      policy: formatPolicy(policy)
    })
  } catch (err) {
    return next(err)
  }
}
