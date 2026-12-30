// BankSafe AI — Customer Dashboard Page
// Total account balance, account info, recent transactions, income/expense summary, quick actions.

import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { bankingApi } from '../../api'
import { Card } from '../../components/ui'
import { CreditCard, Wallet, Send, BarChart2, DollarSign, Clock, CheckCircle2, ArrowRight } from 'lucide-react'

export const Dashboard = () => {
  const { user } = useAuth()
  const [account, setAccount] = useState(null)
  const [transactions, setTransactions] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const load = async () => {
      try {
        const [acct, txns] = await Promise.all([
          bankingApi.getAccount(),
          bankingApi.getTransactions(),
        ])
        setAccount(acct)
        setTransactions(txns)
      } catch (err) {
        console.error('Failed to load dashboard data:', err)
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [])

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-3 border-navy-600 border-t-transparent" aria-label="Loading" />
      </div>
    )
  }

  const income = transactions
    .filter((t) => t.type === 'credit')
    .reduce((sum, t) => sum + t.amount, 0)
  const expense = transactions
    .filter((t) => t.type === 'debit')
    .reduce((sum, t) => sum + Math.abs(t.amount), 0)

  const recent = transactions.slice(0, 5)

  const actions = [
    { label: 'Send Money', icon: Send, path: '/transactions' },
    { label: 'Request Limit Change', icon: DollarSign, path: '/cards' },
    { label: 'View Statements', icon: FileTextIcon, path: '/transactions' },
    { label: 'Block a Card', icon: ShieldIcon, path: '/cards' },
  ]

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold text-navy-900">Dashboard</h2>
        <p className="text-slate-500">Welcome back, {user?.name}</p>
      </div>

      {/* Balance cards */}
      <GridTwo className="space-y-6">
        <Card>
          <div className="flex items-start justify-between">
            <div>
              <p className="text-sm font-medium text-slate-500">Total Balance</p>
              <p className="text-3xl font-bold text-navy-900">
                ${account?.balance.toFixed(2) || '0.00'}
              </p>
              <p className="text-sm text-slate-400">Available: ${account?.availableBalance?.toFixed(2) || '0.00'}</p>
            </div>
            <div className="p-3 rounded-lg bg-teal-50 text-teal-600">
              <Wallet className="w-8 h-8" aria-hidden="true" />
            </div>
          </div>
        </Card>

        <Card>
          <div className="flex items-start justify-between">
            <div>
              <p className="text-sm font-medium text-slate-500">Daily Transfer Limit</p>
              <p className="text-3xl font-bold text-navy-900">
                ${account?.dailyLimit?.toFixed(2) || '0.00'}
              </p>
              <p className="text-sm text-slate-400">Used today: ${account?.dailyUsed?.toFixed(2) || '0.00'}</p>
            </div>
            <div className="p-3 rounded-lg bg-navy-50 text-navy-600">
              <CreditCard className="w-8 h-8" aria-hidden="true" />
            </div>
          </div>
        </Card>
      </GridTwo>

      {/* Income / Expense summary */}
      <GridTwo className="space-y-6">
        <Card>
          <div className="flex items-start justify-between">
            <div>
              <div className="flex items-center gap-2 mb-3">
                <span className="text-sm font-medium text-slate-500">Income This Period</span>
                <span className="text-xs font-medium bg-teal-100 text-teal-700 rounded-full px-2 py-0.5">+</span>
              </div>
              <p className="text-2xl font-bold text-teal-600">+${income.toFixed(2)}</p>
              <p className="text-sm text-slate-400">Credits received</p>
            </div>
            <div className="p-3 rounded-lg bg-teal-100 text-teal-600">
              <BarChart2 className="w-8 h-8" aria-hidden="true" />
            </div>
          </div>
        </Card>

        <Card>
          <div className="flex items-start justify-between">
            <div>
              <div className="flex items-center gap-2 mb-3">
                <span className="text-sm font-medium text-slate-500">Expenses This Period</span>
                <span className="text-xs font-medium bg-red-100 text-red-700 rounded-full px-2 py-0.5">-</span>
              </div>
              <p className="text-2xl font-bold text-red-600">-${expense.toFixed(2)}</p>
              <p className="text-sm text-slate-400">Debits posted</p>
            </div>
            <div className="p-3 rounded-lg bg-red-100 text-red-600">
              <DollarSign className="w-8 h-8" aria-hidden="true" />
            </div>
          </div>
        </Card>
      </GridTwo>

      {/* Quick actions */}
      <Card>
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-bold text-navy-900">Quick Banking Actions</h3>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {actions.map((action) => (
            <a
              key={action.label}
              href={action.path}
              className="flex flex-col items-center gap-2 p-3 rounded-lg bg-slate-50 hover:bg-navy-50 border border-slate-200 hover:border-navy-300 text-navy-600 hover:text-navy-800 transition-colors text-sm font-medium"
            >
              <action.icon className="w-5 h-5 mb-1" aria-hidden="true" />
              {action.label}
              <ArrowRight className="w-3 h-3 mt-1" aria-hidden="true" />
            </a>
          ))}
        </div>
      </Card>

      {/* Recent transactions */}
      <Card>
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-bold text-navy-900">Recent Transactions</h3>
          <Link to="/transactions" className="text-sm font-medium text-navy-600 hover:text-navy-800">
            View all
          </Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="text-slate-500">
                <th className="pb-3 font-medium text-xs uppercase tracking-wider">Date</th>
                <th className="pb-3 font-medium text-xs uppercase tracking-wider">Merchant</th>
                <th className="pb-3 font-medium text-xs uppercase tracking-wider">Category</th>
                <th className="pb-3 font-medium text-xs uppercase tracking-wider text-right">Amount</th>
                <th className="pb-3 font-medium text-xs uppercase tracking-wider">Status</th>
              </tr>
            </thead>
            <tbody>
              {recent.map((txn) => (
                <tr key={txn.id} className="border-b border-slate-100 hover:bg-slate-50 transition-colors">
                  <td className="p-3 text-slate-800">{txn.date}</td>
                  <td className="p-3 font-medium text-navy-800">{txn.merchant}</td>
                  <td className="p-3 text-slate-600 capitalize">{txn.category}</td>
                  <td className="p-3 font-medium text-right">
                    {txn.type === 'credit' ? '+' : '-'}${Math.abs(txn.amount).toFixed(2)}
                  </td>
                  <td className="p-3">
                    <span className="text-xs font-medium bg-teal-100 text-teal-700 px-2 py-1 rounded">
                      {txn.status}
                    </span>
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

/* Lucide FileText alias — kept inline to avoid extra imports */
const FileTextIcon = (props) => <span className="w-5 h-5 inline-block border-b-2 border-navy-600 pb-1" {...props} aria-hidden="true" />
const ShieldIcon = (props) => <span className="w-5 h-5 inline-block border-b-2 border-navy-600 pb-1" {...props} aria-hidden="true" />
