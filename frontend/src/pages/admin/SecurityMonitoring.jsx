// =====================================================================
// BankSafe AI — Administrator Security Monitoring Page
// ---------------------------------------------------------------------
// Event category, severity, timestamp, action taken, sanitized event details.
// =====================================================================

import { useState, useEffect } from 'react'
import { Card } from '../../components/ui'
import { adminApi } from '../../api'
import { X, Search, Activity } from 'lucide-react'

export const SecurityMonitoring = () => {
  const [events, setEvents] = useState([])
  const [loading, setLoading] = useState(true)
  const [selectedEvent, setSelectedEvent] = useState(null)
  const [search, setSearch] = useState('')
  const [severityFilter, setSeverityFilter] = useState('all')

  useEffect(() => {
    const load = async () => {
      try {
        const data = await adminApi.getSecurityEvents()
        setEvents(data)
      } catch (err) {
        console.error('Failed to load security events:', err)
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [])

  const filtered = events.filter((event) => {
    const matchesSearch =
      event.category.toLowerCase().includes(search.toLowerCase()) ||
      event.detailsSanitized.toLowerCase().includes(search.toLowerCase())
    const matchesSeverity = severityFilter === 'all' || event.severity === severityFilter
    return matchesSearch && matchesSeverity
  })

  const severityVariant = (severity) => {
    if (severity === 'Critical') return 'bg-red-100 text-red-800'
    if (severity === 'High') return 'bg-amber-100 text-amber-800'
    if (severity === 'Medium') return 'bg-slate-100 text-slate-800'
    if (severity === 'Low') return 'bg-green-100 text-green-800'
    return 'bg-gray-200 text-gray-600'
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16">
        <div className="animate-spin rounded-full h-8 w-8 border-2 border-navy-600 border-t-transparent" aria-label="Loading" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold text-navy-900">Security Monitoring</h2>
          <p className="text-sm text-slate-500">
            Event category, severity, timestamp, action taken and sanitized details
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 self-start rounded-full bg-navy-50 px-3 py-1 text-xs font-medium text-navy-700">
          <Activity className="h-3.5 w-3.5" aria-hidden="true" />
          {filtered.length} event{filtered.length !== 1 ? 's' : ''}
        </span>
      </div>

      {/* Filters */}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
          <input
            type="text"
            placeholder="Search category or details..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm outline-none transition focus:border-navy-400 focus:ring-2 focus:ring-navy-200"
          />
        </div>
        <select
          value={severityFilter}
          onChange={(e) => setSeverityFilter(e.target.value)}
          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none transition focus:border-navy-400 focus:ring-2 focus:ring-navy-200"
        >
          <option value="all">All severities</option>
          <option value="Critical">Critical</option>
          <option value="High">High</option>
          <option value="Medium">Medium</option>
          <option value="Low">Low</option>
        </select>
      </div>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50">
              <tr className="text-slate-500">
                <th className="px-4 py-3 text-xs font-medium uppercase tracking-wider">Category</th>
                <th className="px-4 py-3 text-xs font-medium uppercase tracking-wider">Severity</th>
                <th className="px-4 py-3 text-xs font-medium uppercase tracking-wider">Timestamp</th>
                <th className="px-4 py-3 text-xs font-medium uppercase tracking-wider">Action Taken</th>
                <th className="px-4 py-3 text-xs font-medium uppercase tracking-wider">Sanitized Details</th>
                <th className="px-4 py-3 text-xs font-medium uppercase tracking-wider"></th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((event) => (
                <tr key={event.id} className="border-t border-slate-100 hover:bg-slate-50">
                  <td className="px-4 py-3 font-medium text-navy-800">{event.category}</td>
                  <td className="px-4 py-3">
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${severityVariant(event.severity)}`}>
                      {event.severity}
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-slate-600">{event.timestamp}</td>
                  <td className="px-4 py-3 text-slate-600">{event.actionTaken}</td>
                  <td className="max-w-xs truncate px-4 py-3 text-slate-500">{event.detailsSanitized}</td>
                  <td className="px-4 py-3">
                    <button
                      onClick={() => setSelectedEvent(event)}
                      className="text-xs font-medium text-navy-600 underline decoration-slate-300 hover:text-navy-800"
                    >
                      Details
                    </button>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                    No security events match your filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Event detail dialog */}
      {selectedEvent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-navy-950/50"
            onClick={() => setSelectedEvent(null)}
            aria-hidden="true"
          />
          <div className="relative w-full max-w-md rounded-2xl bg-white p-5 shadow-lift" role="dialog" aria-modal="true">
            <div className="flex items-start justify-between">
              <h3 className="text-lg font-bold text-navy-900">{selectedEvent.category}</h3>
              <button
                onClick={() => setSelectedEvent(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-navy-800"
                aria-label="Close dialog"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            <div className="mt-4 space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-500">Severity</span>
                <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${severityVariant(selectedEvent.severity)}`}>
                  {selectedEvent.severity}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Timestamp</span>
                <span className="font-medium text-navy-800">{selectedEvent.timestamp}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Action taken</span>
                <span className="font-medium text-navy-800">{selectedEvent.actionTaken}</span>
              </div>
            </div>
            <div className="mt-4 rounded-lg bg-slate-50 p-3 text-sm text-slate-600">
              <p className="mb-1 font-medium text-navy-800">Sanitized details</p>
              <p>{selectedEvent.detailsSanitized}</p>
            </div>
            <div className="mt-4 flex justify-end">
              <button
                onClick={() => setSelectedEvent(null)}
                className="rounded-lg bg-navy-600 px-4 py-2 text-sm font-medium text-white hover:bg-navy-700"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
