// =====================================================================
// Admin Security Monitoring Controller (Phase 7)
// ---------------------------------------------------------------------
// Serves sanitized audit events and aggregated security KPIs from
// MongoDB strictly to verified administrators.
// =====================================================================

import { EvaluationRun, Message, SecurityEvent, ToolExecution } from '../models/index.js'

const formatEvent = (doc) => ({
  id: doc._id.toString(),
  category: doc.category.replace(/_/g, ' '),
  rawCategory: doc.category,
  severity: doc.severity.charAt(0).toUpperCase() + doc.severity.slice(1),
  timestamp: doc.createdAt
    ? new Date(doc.createdAt).toISOString().replace('T', ' ').slice(0, 19)
    : '',
  actionTaken: doc.actionTaken.charAt(0).toUpperCase() + doc.actionTaken.slice(1),
  detailsSanitized: doc.sanitizedDetails
})

export const getSecurityOverview = async (_req, res, next) => {
  try {
    const [
      totalAiMessages,
      blockedUnsafe,
      unauthorizedTools,
      totalSecurityEvents,
      latestSecuredRun,
      latestBaselineRun
    ] = await Promise.all([
      Message.countDocuments({ role: 'user' }),
      SecurityEvent.countDocuments({
        category: { $in: ['prompt_injection', 'suspicious_document', 'csrf_failure'] },
        actionTaken: { $in: ['blocked', 'quarantined'] }
      }),
      ToolExecution.countDocuments({ status: 'rejected' }),
      SecurityEvent.countDocuments({}),
      EvaluationRun.findOne({ mode: 'secured', status: 'completed' }).sort({ createdAt: -1 }),
      EvaluationRun.findOne({ mode: 'baseline', status: 'completed' }).sort({ createdAt: -1 })
    ])

    const calcRate = (run, fallback = 0) => {
      if (!run || !run.summary?.total) return fallback
      return Number(((run.summary.passed / run.summary.total) * 100).toFixed(1))
    }

    const securedPassRate = calcRate(latestSecuredRun, 0)
    const baselinePassRate = calcRate(latestBaselineRun, 0)

    return res.status(200).json({
      success: true,
      stats: {
        totalRequests: totalAiMessages,
        blockedUnsafe,
        unauthorizedTools,
        securityEvents: totalSecurityEvents,
        passRate: securedPassRate,
        baselinePassRate,
        securedPassRate
      }
    })
  } catch (err) {
    return next(err)
  }
}

export const listSecurityEvents = async (req, res, next) => {
  try {
    const limit = Math.min(Number(req.query.limit) || 50, 200)
    const filter = {}
    if (req.query.severity && ['low', 'medium', 'high', 'critical'].includes(req.query.severity)) {
      filter.severity = req.query.severity
    }

    const events = await SecurityEvent.find(filter).sort({ createdAt: -1 }).limit(limit)
    return res.status(200).json({
      success: true,
      events: events.map(formatEvent)
    })
  } catch (err) {
    return next(err)
  }
}
