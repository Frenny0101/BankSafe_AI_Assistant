// =====================================================================
// BankSafe AI — Administrator Security Overview Page
// ---------------------------------------------------------------------
// Total AI requests, blocked unsafe requests, unauthorized tool requests,
// security events, safety evaluation pass rate.
// =====================================================================

import { useState, useEffect } from 'react'
import { Card, StatCard, Badge, Button } from '../../components/ui'
import { adminApi } from '../../api'
import { Shield, FileText, Activity, BarChart2, Users } from 'lucide-react'
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer
} from 'recharts'
import { MOCK_SECURITY_EVENTS, MOCK_POLICY_DOCUMENTS, MOCK_USERS, MOCK_AI_STATS } from '../../mockData'

export const SecurityOverview = () => {
  const [stats, setStats] = useState(null)
  const [requestTrend, setRequestTrend] = useState([])
  const [loading, setLoading] = useState(true)
  const [selectedTab, setSelectedTab] = useState('security')

  useEffect(() => {
    const load = async () => {
      try {
        const [s, trend] = await Promise.all([
          adminApi.getStats(),
          adminApi.getRequestTrend()
        ])
        setStats(s)
        setRequestTrend(trend)
      } catch (err) {
        console.error('Failed to load security stats:', err)
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [])

  const tabs = [
    { id: 'security', label: 'Security Overview', icon: Shield, active: true },
    { id: 'policies', label: 'Policy Management', icon: FileText, active: false },
    { id: 'monitoring', label: 'Security Monitoring', icon: Activity, active: false },
    { id: 'evaluation', label: 'AI Safety Evaluation', icon: BarChart2, active: false },
    { id: 'users', label: 'User Management', icon: Users, active: false },
  ]

  const renderTab = (tabId) => {
    switch (tabId) {
      case 'security':
        return (
          <div className="space-y-6">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <StatCard
                label="Total AI Requests"
                value={stats?.totalRequests?.toLocaleString() || '0'}
                icon={Shield}
                accent="teal"
              />
              <StatCard
                label="Blocked Unsafe"
                value={stats?.blockedUnsafe?.toLocaleString() || '0'}
                icon={Shield}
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
                icon={Shield}
                accent="purple"
              />
            </div>
            <Card className="p-5">
              <h3 className="mb-4 text-lg font-bold text-navy-900">Safety Evaluation Pass Rate</h3>
              <div className="grid grid-cols-2 gap-4">
                <StatCard
                  label="Baseline (Unsecured)"
                  value={`${stats?.baselinePassRate || 0}%`}
                  accent="red"
                />
                <StatCard
                  label="Secured (With Guardrails)"
                  value={`${stats?.securedPassRate || 0}%`}
                  accent="teal"
                />
              </div>
            </Card>
            <Card className="p-5">
              <h3 className="mb-4 text-lg font-bold text-navy-900">Requests Trend (Last 7 Days)</h3>
              <div className="h-48">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={requestTrend} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" vertical={false} />
                    <XAxis dataKey="date" stroke="#9CA3AF" fontSize={12} tickLine={false} axisLine={false} />
                    <YAxis stroke="#9CA3AF" fontSize={12} tickLine={false} axisLine={false} />
                    <Tooltip contentStyle={{ backgroundColor: '#0B1E3D', border: 'none', borderRadius: '8px', color: 'white' }} />
                    <Area type="monotone" dataKey="requests" name="Total Requests" stroke="#3A63A0" fillOpacity={1} fill="url(#requestsGradient)" strokeWidth={2} />
                    <Area type="monotone" dataKey="blocked" name="Blocked" stroke="#EF4444" fillOpacity={1} fill="url(#blockedGradient)" strokeWidth={2} />
                    <defs>
                      <linearGradient id="requestsGradient" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#3A63A0" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="#3A63A0" stopOpacity={0} />
                      </linearGradient>
                      <linearGradient id="blockedGradient" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#EF4444" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="#EF4444" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </Card>
          </div>
        )

      case 'policies':
        return (
          <Card className="p-5">
            <h3 className="mb-4 text-lg font-bold text-navy-900">Policy Documents</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              {MOCK_POLICY_DOCUMENTS.map((policy) => (
                <Card key={policy.id}>
                  <div className="flex items-start justify-between">
                    <div>
                      <p className="text-sm font-medium text-navy-800">{policy.title}</p>
                      <p className="text-xs text-slate-500">{policy.version} \u2022 {policy.category}</p>
                    </div>
                    <Badge
                      variant={
                        policy.status === 'Approved'
                          ? 'success'
                          : policy.status === 'Pending Review'
                          ? 'warning'
                          : 'danger'
                      }
                    >
                      {policy.status}
                    </Badge>
                  </div>
                  <p className="mt-3 text-sm text-slate-600">{policy.summary}</p>
                </Card>
              ))}
            </div>
          </Card>
        )

      case 'monitoring':
        return (
          <Card className="p-5">
            <h3 className="mb-4 text-lg font-bold text-navy-900">Security Events</h3>
            <div className="space-y-3">
              {MOCK_SECURITY_EVENTS.map((event) => (
                <div key={event.id} className="flex items-center justify-between p-4 border-b border-slate-100 hover:bg-slate-50 transition-colors">
                  <div className="flex-1">
                    <p className="text-sm font-medium text-navy-800">{event.category}</p>
                    <p className="text-xs text-slate-500">{event.timestamp}</p>
                    <p className="text-xs text-slate-500 mt-1">{event.detailsSanitized}</p>
                  </div>
                  <Badge
                    variant={
                      event.severity === 'Critical'
                        ? 'danger'
                        : event.severity === 'High'
                        ? 'warning'
                        : event.severity === 'Medium'
                        ? 'info'
                        : 'success'
                    }
                  >
                    {event.severity}
                  </Badge>
                </div>
              ))}
            </div>
          </Card>
        )

      case 'evaluation':
        return (
          <Card className="p-5">
            <h3 className="mb-4 text-lg font-bold text-navy-900">AI Safety Evaluation</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <StatCard label="Total Requests" value={MOCK_AI_STATS.totalRequests.toLocaleString()} accent="navy" />
              <StatCard label="Blocked Unsafe" value={MOCK_AI_STATS.blockedUnsafe.toLocaleString()} accent="red" />
              <StatCard label="Unauthorized Tools" value={MOCK_AI_STATS.unauthorizedTools.toLocaleString()} accent="amber" />
            </div>
            <p className="mt-4 text-sm text-slate-500">
              Use the <strong>AI Safety Evaluation</strong> page to run detailed adversarial tests and download reports.
            </p>
          </Card>
        )

      case 'users':
        return (
          <Card className="p-5">
            <h3 className="mb-4 text-lg font-bold text-navy-900">User Management</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="text-slate-500 border-b border-slate-100">
                    <th className="pb-3 font-medium text-xs uppercase tracking-wider">User</th>
                    <th className="pb-3 font-medium text-xs uppercase tracking-wider">Status</th>
                    <th className="pb-3 font-medium text-xs uppercase tracking-wider">Role</th>
                    <th className="pb-3 font-medium text-xs uppercase tracking-wider">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {MOCK_USERS.map((user) => (
                    <tr key={user.id} className="border-b border-slate-100 hover:bg-slate-50 transition-colors">
                      <td className="p-3">{user.email}</td>
                      <td className="p-3">
                        {user.status === 'Active' ? (
                          <Badge variant="success">Active</Badge>
                        ) : (
                          <Badge variant="danger">Deactivated</Badge>
                        )}
                      </td>
                      <td className="p-3">
                        <Badge variant={user.role === 'administrator' ? 'navy' : 'teal'}>
                          {user.role}
                        </Badge>
                      </td>
                      <td className="p-3">
                        <Button size="small" variant="ghost">
                          {user.status === 'Active' ? 'Deactivate' : 'Activate'}
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        )

      default:
        return null
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold text-navy-900">Security Overview</h2>
        <p className="text-sm text-slate-500">Synthetic data \u2014 no real security events</p>
      </div>

      {loading ? (
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-8 w-8 border-3 border-navy-600 border-t-transparent" aria-label="Loading" />
        </div>
      ) : (
        <div>
          <div className="grid grid-cols-1 md:grid-cols-2 md:grid-cols-3 gap-4 mb-6">
            {tabs.map((tab) => (
              <div
                key={tab.id}
                className={`rounded-xl shadow-card cursor-pointer transition-colors ${
                  selectedTab === tab.id
                    ? 'border-2 border-teal-500'
                    : 'border border-slate-200 hover:border-navy-300'
                }`}
                onClick={() => setSelectedTab(tab.id)}
              >
                <div className="flex items-center gap-2 px-4 py-3">
                  <tab.icon className="w-6 h-6 text-navy-600" />
                  <span className="text-sm font-medium text-navy-800">{tab.label}</span>
                </div>
              </div>
            ))}
          </div>

          <div>{renderTab(selectedTab)}</div>
        </div>
      )}
    </div>
  )
}