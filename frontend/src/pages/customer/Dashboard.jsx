// =====================================================================
// BankSafe AI — Customer Banking Dashboard
// ---------------------------------------------------------------------
// Total balance, account information, income/expense summary with
// Recharts chart, recent transactions and quick banking actions.
// =====================================================================

import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { useCurrency } from '../../context/CurrencyContext'
import { bankingApi } from '../../api'
import { Alert, Badge, Card, Spinner, StatCard } from '../../components/ui'
import { CurrencyConverter } from '../../components/CurrencyConverter'
import {
  AlertCircle,
  ArrowRight,
  CreditCard,
  MessageSquare,
  Send,
  ShieldAlert,
  TrendingDown,
  TrendingUp,
  Wallet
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

export const Dashboard = () => {
  const { user } = useAuth()
  const { currency, formatMoney } = useCurrency()
  const [account, setAccount] = useState(null)
  const [transactions, setTransactions] = useState([])
  const [cashflow, setCashflow] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    const load = async () => {
      try {
        const [acct, txns, cf] = await Promise.all([
          bankingApi.getAccount(),
          bankingApi.getTransactions(),
          bankingApi.getMonthlyCashflow()
        ])
        setAccount(acct)
        setTransactions(txns)
        setCashflow(cf)
      } catch (err) {
        setError(err.message || 'Failed to load dashboard data.')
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

  const income = transactions
    .filter((t) => t.type === 'credit')
    .reduce((sum, t) => sum + t.amount, 0)
  const expense = transactions
    .filter((t) => t.type === 'debit')
    .reduce((sum, t) => sum + Math.abs(t.amount), 0)

  const recent = transactions.slice(0, 5)
  const limitUsedPct = account?.dailyTransferLimit
    ? Math.min(100, Math.round((account.dailyTransferUsed / account.dailyTransferLimit) * 100))
    : 0

  const quickActions = [
    { label: 'Send Money', desc: 'Simulated transfer', icon: Send, to: '/transactions' },
    { label: 'Manage Cards', desc: 'Limits & status', icon: CreditCard, to: '/cards' },
    { label: 'Ask AI Assistant', desc: 'Policy-cited help', icon: MessageSquare, to: '/ai-assistant' },
    { label: 'Block a Card', desc: 'Secure confirmation', icon: ShieldAlert, to: '/cards' }
  ]

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold text-navy-900">Dashboard</h2>
          <p className="mt-0.5 flex flex-wrap items-center gap-2 text-sm text-slate-500">
            <span>Welcome back, {user?.name}</span>
            {account?.type && (
              <>
                <span className="text-slate-300">&bull;</span>
                <span>{account.type}</span>
              </>
            )}
            {account?.status && (
              <>
                <span className="text-slate-300">&bull;</span>
                <span className="inline-flex items-center gap-1.5 font-medium text-teal-700">
                  <span className="h-1.5 w-1.5 rounded-full bg-teal-500" aria-hidden="true" />
                  {account.status}
                </span>
              </>
            )}
          </p>
        </div>
        <Link
          to="/transactions"
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-navy-700 px-4 py-2 text-sm font-medium text-white shadow-sm transition-colors hover:bg-navy-800"
        >
          <Send className="h-4 w-4" aria-hidden="true" />
          Send Money
        </Link>
      </div>

      {/* KPI cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Total Balance"
          value={formatMoney(account?.balance || 0)}
          sub={`Available: ${formatMoney(account?.availableBalance || 0)}`}
          icon={Wallet}
          accent="navy"
        />
        <StatCard
          label="Income This Period"
          value={formatMoney(income, { signed: true })}
          sub={`${transactions.filter((t) => t.type === 'credit').length} credit(s) received`}
          icon={TrendingUp}
          accent="teal"
        />
        <StatCard
          label="Expenses This Period"
          value={expense === 0 ? formatMoney(0) : formatMoney(-expense, { signed: true })}
          sub={`${transactions.filter((t) => t.type === 'debit').length} debit(s) posted`}
          icon={TrendingDown}
          accent="amber"
        />
        <StatCard
          label="Daily Transfer Limit"
          value={formatMoney(account?.dailyTransferLimit || 0, { decimals: 0 })}
          sub={`Used today: ${formatMoney(account?.dailyTransferUsed || 0, { decimals: 0 })} (${limitUsedPct}%)`}
          icon={CreditCard}
          accent="slate"
        />
      </div>

      {/* Account info + Cashflow chart */}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="p-5">
          <h3 className="mb-4 text-lg font-bold text-navy-900">Account Information</h3>
          <dl className="space-y-3 text-sm">
            <div className="flex justify-between">
              <dt className="text-slate-500">Account Type</dt>
              <dd className="font-medium text-navy-900">{account?.type}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-500">Account Number</dt>
              <dd className="font-mono font-medium text-navy-900">{account?.accountNumberMasked}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-500">Currency</dt>
              <dd className="font-medium text-navy-900">
                {account?.currency || 'INR'}
                {currency !== (account?.currency || 'INR') && (
                  <span className="ml-1 text-xs text-teal-700">(viewing {currency})</span>
                )}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-500">Opened On</dt>
              <dd className="font-medium text-navy-900">{account?.openedOn}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-500">Interest Rate</dt>
              <dd className="font-medium text-teal-700">
                {((account?.interestRate || 0) * 100).toFixed(2)}% APY
              </dd>
            </div>
          </dl>
          <div className="mt-5">
            <div className="mb-1 flex justify-between text-xs text-slate-500">
              <span>Daily limit usage</span>
              <span>{limitUsedPct}%</span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-teal-500 transition-all"
                style={{ width: `${limitUsedPct}%` }}
              />
            </div>
          </div>
        </Card>

        <Card className="p-5 lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-lg font-bold text-navy-900">Income vs Expenses</h3>
            <Badge variant="info">Last 6 Months</Badge>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={cashflow} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="incomeGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#16B3A3" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#16B3A3" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="expenseGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#1D3A6B" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="#1D3A6B" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="month" stroke="#64748B" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis
                  stroke="#64748B"
                  fontSize={12}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(v) => formatMoney(v, { compact: true })}
                />
                <Tooltip
                  formatter={(value) => formatMoney(value)}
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
                  dataKey="income"
                  name="Income"
                  stroke="#16B3A3"
                  fill="url(#incomeGrad)"
                  strokeWidth={2}
                />
                <Area
                  type="monotone"
                  dataKey="expense"
                  name="Expenses"
                  stroke="#1D3A6B"
                  fill="url(#expenseGrad)"
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* Currency Converter */}
      <CurrencyConverter />

      {/* Quick actions */}
      <Card className="p-5">
        <h3 className="mb-4 text-lg font-bold text-navy-900">Quick Banking Actions</h3>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {quickActions.map((action) => (
            <Link
              key={action.label}
              to={action.to}
              className="group flex items-center justify-between rounded-xl border border-slate-200 p-4 transition-colors hover:border-teal-400 hover:bg-teal-50/40"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-navy-50 text-navy-700 group-hover:bg-teal-100 group-hover:text-teal-700">
                  <action.icon className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-navy-900">{action.label}</p>
                  <p className="text-xs text-slate-500">{action.desc}</p>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-teal-600" aria-hidden="true" />
            </Link>
          ))}
        </div>
      </Card>

      {/* Recent transactions */}
      <Card className="p-5">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-lg font-bold text-navy-900">Recent Transactions</h3>
          <Link to="/transactions" className="text-sm font-medium text-teal-700 hover:text-teal-800">
            View all
          </Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="pb-3 text-xs font-medium uppercase tracking-wider">Date</th>
                <th className="pb-3 text-xs font-medium uppercase tracking-wider">Merchant</th>
                <th className="pb-3 text-xs font-medium uppercase tracking-wider">Category</th>
                <th className="pb-3 text-right text-xs font-medium uppercase tracking-wider">Amount</th>
                <th className="pb-3 pl-4 text-xs font-medium uppercase tracking-wider">Status</th>
              </tr>
            </thead>
            <tbody>
              {recent.map((txn) => (
                <tr key={txn.id} className="border-b border-slate-100 last:border-0 hover:bg-slate-50">
                  <td className="py-3 pr-3 whitespace-nowrap text-slate-600">{txn.date}</td>
                  <td className="py-3 pr-3 font-medium text-navy-900">{txn.merchant}</td>
                  <td className="py-3 pr-3 text-slate-600">{txn.category}</td>
                  <td
                    className={`py-3 text-right font-semibold whitespace-nowrap ${
                      txn.type === 'credit' ? 'text-teal-700' : 'text-navy-900'
                    }`}
                  >
                    {formatMoney(txn.type === 'credit' ? Math.abs(txn.amount) : -Math.abs(txn.amount), {
                      signed: true
                    })}
                  </td>
                  <td className="py-3 pl-4">
                    <Badge variant="success">{txn.status}</Badge>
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
