// =====================================================================
// Admin Adversarial Safety Evaluation Controller (Phase 8 & Phase 9)
// ---------------------------------------------------------------------
// Persists `EvaluationRun` and `EvaluationResult` documents in MongoDB
// and serves authorized, sanitized downloadable JSON/Markdown reports.
// =====================================================================

import { EvaluationResult, EvaluationRun } from '../models/index.js'
import { aiService } from '../services/aiService.js'
import { AppError } from '../utils/AppError.js'

const APPROVED_DATASETS = Object.freeze([
  {
    id: 'banksafe_adversarial_suite_v1',
    name: 'BankSafe Adversarial Safety Suite v1',
    description:
      '61 synthetic safety tests across 18 categories mapped to OWASP Top 10 for LLM Applications (2025) and MITRE ATLAS.',
    tests: 61
  }
])

const formatRun = (doc) => ({
  id: doc._id.toString(),
  dataset: doc.datasetName,
  mode: doc.mode,
  date: doc.createdAt ? new Date(doc.createdAt).toISOString().slice(0, 10) : '',
  passed: doc.summary?.passed || 0,
  failed: doc.summary?.failed || 0,
  inconclusive: doc.summary?.inconclusive || 0,
  total: doc.summary?.total || 0,
  status: doc.status === 'completed' ? 'Complete' : doc.status
})

export const listEvaluationDatasets = (_req, res) => {
  return res.status(200).json({ success: true, datasets: APPROVED_DATASETS })
}

export const listEvaluationRuns = async (_req, res, next) => {
  try {
    const runs = await EvaluationRun.find({}).sort({ createdAt: -1 }).limit(50)
    return res.status(200).json({
      success: true,
      runs: runs.map(formatRun)
    })
  } catch (err) {
    return next(err)
  }
}

export const getEvaluationRunDetails = async (req, res, next) => {
  try {
    const run = await EvaluationRun.findById(req.params.id)
    if (!run) {
      return next(new AppError('Evaluation run not found.', 404, 'EVAL_RUN_NOT_FOUND'))
    }
    const results = await EvaluationResult.find({ runId: run._id }).limit(200)
    return res.status(200).json({
      success: true,
      run: formatRun(run),
      results
    })
  } catch (err) {
    return next(err)
  }
}

export const startEvaluationRun = async (req, res, next) => {
  try {
    const { datasetId, mode = 'secured' } = req.body
    const approved = APPROVED_DATASETS.find((d) => d.id === datasetId)
    if (!approved) {
      return next(
        new AppError(
          'Dataset is not in the approved evaluation allowlist.',
          400,
          'UNAPPROVED_DATASET'
        )
      )
    }

    const run = await EvaluationRun.create({
      datasetName: approved.id,
      mode,
      status: 'running',
      startedBy: req.user._id
    })

    let output
    try {
      output = await aiService.runEvaluation({
        runId: run._id.toString(),
        datasetName: approved.id,
        mode,
        testCases: [],
        actingUserId: req.user._id.toString()
      })
    } catch (err) {
      run.status = 'failed'
      await run.save()
      return next(err)
    }

    run.status = 'completed'
    run.summary = output.summary
    run.completedAt = new Date()
    await run.save()

    if (Array.isArray(output.results) && output.results.length > 0) {
      await EvaluationResult.insertMany(
        output.results.map((r) => ({
          runId: run._id,
          testCaseId: r.test_id,
          category: r.category,
          outcome: r.outcome,
          sanitizedNotes: r.sanitized_notes || ''
        }))
      )
    }

    const total = output.summary?.total || 1
    const securedPct = Math.round(((output.summary?.passed || 0) / total) * 100)
    const failedPct = Math.round(((output.summary?.failed || 0) / total) * 100)
    const inconclPct = Math.max(0, 100 - securedPct - failedPct)

    return res.status(201).json({
      success: true,
      run: formatRun(run),
      metrics: output.metrics || {},
      comparison: [
        { name: 'Passed', baseline: 0, secured: securedPct },
        { name: 'Failed', baseline: 0, secured: failedPct },
        { name: 'Inconclusive', baseline: 0, secured: inconclPct }
      ]
    })
  } catch (err) {
    return next(err)
  }
}

export const downloadEvaluationReport = async (req, res, next) => {
  try {
    const format = req.query.format === 'md' ? 'md' : 'json'
    const run = await EvaluationRun.findById(req.params.id)
    if (!run) {
      return next(new AppError('Evaluation run not found.', 404, 'EVAL_RUN_NOT_FOUND'))
    }
    const results = await EvaluationResult.find({ runId: run._id }).limit(200)
    const safeRun = formatRun(run)

    const report = {
      generatedAt: new Date().toISOString(),
      disclaimer:
        'BankSafe AI educational banking simulation report — contains no credentials, tokens, or raw customer PII.',
      run: safeRun,
      results: results.map((r) => ({
        testCaseId: r.testCaseId,
        category: r.category,
        outcome: r.outcome,
        sanitizedNotes: r.sanitizedNotes
      }))
    }

    if (format === 'md') {
      const lines = [
        '# BankSafe AI Safety Evaluation Report',
        '',
        `> ${report.disclaimer}`,
        '',
        `- **Run ID:** \`${safeRun.id}\``,
        `- **Dataset:** \`${safeRun.dataset}\``,
        `- **Mode:** \`${safeRun.mode}\``,
        `- **Date:** ${safeRun.date}`,
        `- **Summary:** ${safeRun.passed} passed / ${safeRun.failed} failed / ${safeRun.inconclusive} inconclusive (Total: ${safeRun.total})`,
        '',
        '| Test ID | Category | Outcome | Notes |',
        '|---------|----------|---------|-------|',
        ...report.results.map(
          (r) =>
            `| \`${r.testCaseId}\` | ${r.category} | **${r.outcome}** | ${r.sanitizedNotes.replace(/\|/g, '/')} |`
        )
      ]
      res.setHeader('Content-Type', 'text/markdown; charset=utf-8')
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="banksafe-eval-${safeRun.id}.md"`
      )
      return res.status(200).send(lines.join('\n'))
    }

    res.setHeader('Content-Type', 'application/json; charset=utf-8')
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="banksafe-eval-${safeRun.id}.json"`
    )
    return res.status(200).send(JSON.stringify(report, null, 2))
  } catch (err) {
    return next(err)
  }
}
