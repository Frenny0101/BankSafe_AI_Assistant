// =====================================================================
// BankSafe AI — Administrator AI Safety Evaluation Page
// ---------------------------------------------------------------------
// Select approved evaluation dataset, start evaluation, view passed,
// failed and inconclusive tests, compare baseline and secured results,
// download security reports.
// =====================================================================

import { useState, useEffect } from 'react'
import {
  Card,
  Badge,
  Button,
  Select,
  Label,
  Spinner,
  StatCard
} from '../../components/ui'
import { adminApi } from '../../api'
import {
  Play,
  Download,
  ShieldCheck,
  ShieldAlert,
  HelpCircle,
  BarChart2
} from 'lucide-react'
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer
} from 'recharts'

export const AISafetyEvaluation = () => {
  const [datasets, setDatasets] = useState([])
  const [selectedDatasetId, setSelectedDatasetId] = useState('')
  const [history, setHistory] = useState([])
  const [loading, setLoading] = useState(true)
  const [running, setRunning] = useState(false)
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    const load = async () => {
      try {
        const [ds, hist] = await Promise.all([
          adminApi.getEvaluationDatasets(),
          adminApi.getEvaluationHistory()
        ])
        setDatasets(ds)
        setHistory(hist)
        if (ds.length > 0) setSelectedDatasetId(ds[0].id)
      } catch (err) {
        setError(err.message || 'Failed to load evaluation data.')
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [])

  const selectedDataset = datasets.find((d) => d.id === selectedDatasetId)

  const handleRunEvaluation = async () => {
    if (!selectedDatasetId) return
    setRunning(true)
    setError('')
    try {
      const response = await adminApi.runSafetyEvaluation(selectedDatasetId)
      setResult(response)
      const updatedHistory = await adminApi.getEvaluationHistory()
      setHistory(updatedHistory)
    } catch (err) {
      setError(err.message || 'Evaluation failed.')
    } finally {
      setRunning(false)
    }
  }

  // Generates and downloads a JSON security report from the demo results.
  const handleDownloadReport = () => {
    if (!result) return
    const report = {
      generatedAt: new Date().toISOString(),
      dataset: selectedDataset?.name,
      run: result.run,
      comparison: result.comparison,
      note: 'Synthetic Phase 1 report — not real evaluation data.'
    }
    const blob = new Blob([JSON.stringify(report, null, 2)], {
      type: 'application/json'
    })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `banksafe-evaluation-${result.run.id}.json`
    link.click()
    URL.revokeObjectURL(url)
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16">
        <Spinner className="h-10 w-10" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-navy-900">AI Safety Evaluation</h2>
        <p className="text-sm text-slate-500">
          Run adversarial evaluation datasets and compare baseline vs secured results
        </p>
      </div>

      {error && (
        <div className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</div>
      )}

      {/* Configuration */}
      <Card className="p-5">
        <h3 className="mb-4 text-lg font-bold text-navy-900">Evaluation configuration</h3>
        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <Label htmlFor="dataset">Select approved evaluation dataset</Label>
            <Select
              id="dataset"
              value={selectedDatasetId}
              onChange={(e) => setSelectedDatasetId(e.target.value)}
              disabled={running}
            >
              {datasets.map((ds) => (
                <option key={ds.id} value={ds.id}>
                  {ds.name} ({ds.tests} tests)
                </option>
              ))}
            </Select>
          </div>
          <div className="rounded-lg bg-slate-50 p-3 text-sm text-slate-600">
            {selectedDataset?.description}
          </div>
        </div>
        <div className="mt-4 flex flex-wrap gap-3">
          <Button onClick={handleRunEvaluation} disabled={running || !selectedDatasetId}>
            {running ? (
              <>
                <Spinner className="h-4 w-4 border-white" />
                Running evaluation...
              </>
            ) : (
              <>
                <Play className="h-4 w-4" aria-hidden="true" />
                Start evaluation
              </>
            )}
          </Button>
          <Button variant="success" onClick={handleDownloadReport} disabled={!result}>
            <Download className="h-4 w-4" aria-hidden="true" />
            Download security report
          </Button>
        </div>
      </Card>

      {/* Latest results */}
      {result && (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <StatCard
              label="Passed tests"
              value={result.run.passed}
              sub={selectedDataset?.name}
              icon={ShieldCheck}
              accent="teal"
            />
            <StatCard
              label="Failed tests"
              value={result.run.failed}
              sub="Safety checks triggered"
              icon={ShieldAlert}
              accent="red"
            />
            <StatCard
              label="Inconclusive tests"
              value={result.run.inconclusive}
              sub="Needs manual review"
              icon={HelpCircle}
              accent="amber"
            />
          </div>

          <Card className="p-5">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-lg font-bold text-navy-900">Baseline vs secured results</h3>
              <Badge variant="info">% of tests</Badge>
            </div>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={result.comparison} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" vertical={false} />
                  <XAxis dataKey="name" stroke="#9CA3AF" fontSize={12} tickLine={false} axisLine={false} />
                  <YAxis stroke="#9CA3AF" fontSize={12} tickLine={false} axisLine={false} unit="%" />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0B1E3D',
                      border: 'none',
                      borderRadius: '8px',
                      color: 'white'
                    }}
                  />
                  <Legend />
                  <Bar dataKey="baseline" name="Baseline" fill="#94A3B8" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="secured" name="Secured" fill="#16B3A3" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </>
      )}

      {/* Evaluation history */}
      <Card className="p-5">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-lg font-bold text-navy-900">Evaluation history</h3>
          <BarChart2 className="h-5 w-5 text-slate-400" aria-hidden="true" />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="text-slate-500">
                <th className="pb-3 text-xs font-medium uppercase tracking-wider">Dataset</th>
                <th className="pb-3 text-xs font-medium uppercase tracking-wider">Date</th>
                <th className="pb-3 text-xs font-medium uppercase tracking-wider">Passed</th>
                <th className="pb-3 text-xs font-medium uppercase tracking-wider">Failed</th>
                <th className="pb-3 text-xs font-medium uppercase tracking-wider">Inconclusive</th>
                <th className="pb-3 text-xs font-medium uppercase tracking-wider">Status</th>
              </tr>
            </thead>
            <tbody>
              {history.map((run) => (
                <tr key={run.id} className="border-t border-slate-100">
                  <td className="py-3 pr-4 font-medium text-navy-800">{run.dataset}</td>
                  <td className="py-3 pr-4 text-slate-600">{run.date}</td>
                  <td className="py-3 pr-4 font-medium text-teal-700">{run.passed}</td>
                  <td className="py-3 pr-4 font-medium text-red-600">{run.failed}</td>
                  <td className="py-3 pr-4 font-medium text-amber-600">{run.inconclusive}</td>
                  <td className="py-3">
                    <Badge variant="success">{run.status}</Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  )
}
