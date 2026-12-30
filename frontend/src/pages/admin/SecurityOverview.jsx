// =====================================================================
// BankSafe AI — Administrator Security Overview Page
// ---------------------------------------------------------------------
// Displays KPIs via adminApi (never imports mock data directly):
//   • Total AI requests
//   • Blocked unsafe requests
//   • Unauthorized tool requests
//   • Security events
//   • Safety evaluation pass rate (baseline vs secured)
//   • 7-day request & blocked trend chart
// =====================================================================

import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { adminApi } from '../../api'
import { Alert, Badge, Card, Spinner, StatCard } from '../../components/ui'
import {
  Activity,
  AlertCircle,
  ArrowRight,
  BarChart2,
  FileText,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Users
} from 'lucide-react'
import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts'

export const SecurityOverview = () => {
  const [stats, setStats] = useState(null)
  const [trend, setTrend] = useState([])
  const [events, setEvents] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    const load = async () => {
      try {
        const [s, t, ev] = await Promise.all([
          adminApi.getStats(),
          adminApi.getRequestTrend(),
          adminApi.getSecurityEvents()
        ])
        setStats(s)
        setTrend(t)
        setEvents(ev.slice(0, 4))
      } catch (err) {
        setError(err.message || 'Failed to load security overview.')
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [])

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Spinner className="h-10 w-10" />
      </div>
    )
  }

  if (error) {
    return (
      <Alert variant="danger" icon={AlertCircle}>
        {error}
      </Alert>
    )
  }

  const quickLinks = [
    { label: 'Policy Management', desc: 'Review & approve docs', icon: FileText, to: '/admin/policies' },
    { label: 'Security Monitoring', desc: 'Inspect event logs', icon: Activity, to: '/admin/monitoring' },
    { label: 'AI Safety Evaluation', desc: 'Run adversarial tests', icon: ShieldCheck, to: '/admin/evaluation' },
    { label: 'User Management', desc: 'Accounts & roles', icon: Users, to: '/admin/users' }
  ]

  const severityVariant = (severity) =>
    severity === 'Critical'
      ? 'danger'
      : severity === 'High'
      ? 'warning'
      : severity === 'Medium'
      ? 'info'
      : 'success'

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold text-navy-900">Security Overview</h2>
          <p className="text-sm text-slate-500">
            Platform AI safety metrics, blocked threats and evaluation pass rate
          </p>
        </div>
        <Badge variant="info">Synthetic Metrics</Badge>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard
          label="Total AI Requests"
          value={stats?.totalRequests?.toLocaleString() || '0'}
          icon={BarChart2}
          accent="navy"
        />
        <StatCard
          label="Blocked Unsafe"
          value={stats?.blockedUnsafe?.toLocaleString() || '0'}
          icon={ShieldAlert}
          accent="red"
        />
        <StatCard
          label="Unauthorized Tools"
          value={stats?.unauthorizedTools?.toLocaleString() || '0'}
          icon={Shield}
          accent="amber"
        />
        <StatCard
          label="Security Events"
          value={stats?.securityEvents?.toLocaleString() || '0'}
          icon={Activity}
          accent="slate"
        />
        <StatCard
          label="Safety Pass Rate"
          value={`${stats?.passRate || 0}%`}
          sub={`Secured: ${stats?.securedPassRate || 0}%`}
          icon={ShieldCheck}
          accent="teal"
        />
      </div>

      {/* Chart + Pass Rate Comparison */}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="p-5 lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-lg font-bold text-navy-900">AI Requests vs Blocked Threats</h3>
            <Badge variant="info">Last 7 Days</Badge>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trend} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="reqGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#1D3A6B" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="#1D3A6B" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="blkGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#EF4444" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#EF4444" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="date" stroke="#64748B" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis stroke="#64748B" fontSize={12} tickLine={false} axisLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0B1E3D',
                    border: 'none',
                    borderRadius: '10px',
                    color: '#fff'
                  }}
                />
                <Legend />
                <Area
                  type="monotone"
                  dataKey="requests"
                  name="Total Requests"
                  stroke="#1D3A6B"
                  fill="url(#reqGrad)"
                  strokeWidth={2}
                />
                <Area
                  type="monotone"
                  dataKey="blocked"
                  name="Blocked Unsafe"
                  stroke="#EF4444"
                  fill="url(#blkGrad)"
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="flex flex-col justify-between p-5">
          <div>
            <h3 className="mb-4 text-lg font-bold text-navy-900">Evaluation Pass Rate</h3>
            <div className="space-y-4">
              <div>
                <div className="mb-1 flex justify-between text-sm">
                  <span className="text-slate-600">Baseline (unsecured)</span>
                  <span className="font-semibold text-navy-900">
                    {stats?.baselinePassRate || 0}%
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-slate-400"
                    style={{ width: `${stats?.baselinePassRate || 0}%` }}
                  />
                </div>
              </div>
              <div>
                <div className="mb-1 flex justify-between text-sm">
                  <span className="text-slate-600">Secured (with guardrails)</span>
                  <span className="font-semibold text-teal-700">
                    {stats?.securedPassRate || 0}%
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-teal-500"
                    style={{ width: `${stats?.securedPassRate || 0}%` }}
                  />
                </div>
              </div>
            </div>
          </div>
          <Link
            to="/admin/evaluation"
            className="mt-6 inline-flex items-center gap-1.5 text-sm font-medium text-teal-700 hover:text-teal-800"
          >
            Open Safety Evaluation
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </Card>
      </div>

      {/* Quick admin navigation */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {quickLinks.map((item) => (
          <Link
            key={item.to}
            to={item.to}
            className="group flex items-center justify-between rounded-2xl bg-white p-4 shadow-card transition-colors hover:ring-1 hover:ring-teal-400"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-navy-50 text-navy-700 group-hover:bg-teal-100 group-hover:text-teal-700">
                <item.icon className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <p className="text-sm font-semibold text-navy-900">{item.label}</p>
                <p className="text-xs text-slate-500">{item.desc}</p>
              </div>
            </div>
            <ArrowRight className="h-4 w-4 text-slate-400 group-hover:text-teal-600" aria-hidden="true" />
          </Link>
        ))}
      </div>

      {/* Recent security events */}
      <Card className="p-5">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-lg font-bold text-navy-900">Recent Security Events</h3>
          <Link to="/admin/monitoring" className="text-sm font-medium text-teal-700 hover:text-teal-800">
            View all
          </Link>
        </div>
        <div className="divide-y divide-slate-100">
          {events.map((ev) => (
            <div key={ev.id} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm font-medium text-navy-900">{ev.category}</p>
                <p className="text-xs text-slate-500">{ev.detailsSanitized}</p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <span className="text-xs text-slate-400">{ev.timestamp}</span>
                <Badge variant={severityVariant(ev.severity)}>{ev.severity}</Badge>
              </div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  )
}
