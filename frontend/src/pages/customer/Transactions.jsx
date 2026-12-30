// =====================================================================
// BankSafe AI — Customer Transactions Page
// ---------------------------------------------------------------------
// Transaction history, search/filter, details, simulated transfer form, confirmation dialog.
// =====================================================================

import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { useSearchParams } from 'react-router-dom'
import { bankingApi } from '../../api'
import { Card, Badge, Button, Input, Label } from '../../components/ui'
import { Search, Filter, Clock, ArrowRight, CheckCircle2, X } from 'lucide-react'
import { Alert } from '../../components/ui'

// Define MOCK_SUGGESTED_QUESTIONS inline for the assistant sidebar
const MOCK_SUGGESTED_QUESTIONS = [
  'How do I block a lost card?',
  'What is my daily transfer limit?',
  'How do I dispute a transaction?',
  'What is your policy on wire transfers?',
  'How do I update my email address?',
  'How do I set up account notifications?'
]

export const Transactions = () => {
  const [transactions, setTransactions] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('all')
  const [transferModal, setTransferModal] = useState(false)
  const [confirmModal, setConfirmModal] = useState(false)
  const [selectedTxn, setSelectedTxn] = useState(null)

  const [transferForm, setTransferForm] = useState({
    toAccount: '',
    amount: '',
    note: '',
  })
  const [transferError, setTransferError] = useState('')
  const [transferLoading, setTransferLoading] = useState(false)

  const categories = ['all', 'Groceries', 'Transport', 'Entertainment', 'Health', 'Dining', 'Income']

  useEffect(() => {
    const load = async () => {
      try {
        const data = await bankingApi.getTransactions()
        setTransactions(data)
      } catch (err) {
        console.error('Failed to load transactions:', err)
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [])

  const filtered = transactions
    .filter((txn) => {
      const matchesSearch =
        txn.merchant.toLowerCase().includes(search.toLowerCase()) ||
        txn.category.toLowerCase().includes(search.toLowerCase())
      const matchesCategory = categoryFilter === 'all' || txn.category === categoryFilter
      return matchesSearch && matchesCategory
    })
    .sort((a, b) => new Date(b.date) - new Date(a.date))

  const handleTransfer = async (e) => {
    e.preventDefault()
    setTransferError('')
    setTransferLoading(true)
    try {
      const result = await bankingApi.transfer({
        toAccount: transferForm.toAccount,
        amount: parseFloat(transferForm.amount),
        note: transferForm.note,
      })
      setTransferModal(false)
      setConfirmModal(false)
      setTransferForm({ toAccount: '', amount: '', note: '' })
      const data = await bankingApi.getTransactions()
      setTransactions(data)
    } catch (err) {
      setTransferError(err.message || 'Transfer failed.')
    } finally {
      setTransferLoading(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold text-navy-900">Transactions</h2>
        <button
          onClick={() => setTransferModal(true)}
          className="flex items-center gap-2 px-4 py-2 bg-navy-600 text-white rounded-lg hover:bg-navy-700 transition-colors text-sm font-medium"
        >
          <SendIcon className="w-4 h-4" aria-hidden="true" />
          Transfer
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" aria-hidden="true" />
          <input
            type="text"
            placeholder="Search merchant or category..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full px-3 py-2 pl-9 rounded-lg border border-slate-300 focus-visible:ring-2 focus-visible:ring-navy-300 focus-visible:border-transparent transition-colors"
          />
        </div>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white focus-visible:ring-2 focus-visible:ring-navy-300 focus-visible:border-transparent"
        >
          {categories.map((cat) => (
            <option key={cat} value={cat}>
              {cat === 'all' ? 'All Categories' : cat}
            </option>
          ))}
        </select>
        <div className="flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-300 bg-white">
          <Clock className="w-4 h-4 text-slate-400" aria-hidden="true" />
          <span className="text-sm text-slate-600">{filtered.length} transaction{filtered.length !== 1 ? 's' : ''}</span>
        </div>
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
              <th className="pb-3 font-medium text-xs uppercase tracking-wider">Actions</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((txn) => (
              <tr key={txn.id} className="border-b border-slate-100 hover:bg-slate-50 transition-colors">
                <td className="p-3 text-slate-800">{txn.date}</td>
                <td className="p-3 font-medium text-navy-800">{txn.merchant}</td>
                <td className="p-3 text-slate-600 capitalize">{txn.category}</td>
                <td className="p-3 font-medium text-right">
                  {txn.type === 'credit' ? '+' : '-'}${'$'}{Math.abs(txn.amount).toFixed(2)}
                </td>
                <td className="p-3">
                  <Badge variant="success">{txn.status}</Badge>
                </td>
                <td className="p-3">
                  <button
                    onClick={() => setSelectedTxn(txn)}
                    className="text-xs text-navy-600 hover:text-navy-800 underline decoration-slate-300 hover:decoration-navy-600"
                  >
                    Details
                  </button>
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={6} className="p-6 text-center text-slate-500">
                  No transactions found.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Transfer modal */}
      <div
        className={transferModal ? 'fixed inset-0 z-50 flex items-center justify-center p-4' : 'hidden'}
      >
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm" onClick={() => setTransferModal(false)} />
        <div className="bg-white rounded-2xl shadow-card p-6 w-full max-w-md">
          <button
            onClick={() => setTransferModal(false)}
            className="absolute top-4 right-4 p-2 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-100"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
          <h3 className="text-lg font-bold text-navy-900 mb-2">Simulated Money Transfer</h3>
          <p className="text-sm text-slate-500 mb-6">
            Enter a recipient account and amount. This is a simulated transfer — no real funds move.
          </p>
          <form onSubmit={handleTransfer} className="space-y-4">
            <div>
              <Label htmlFor="toAccount">Recipient Account</Label>
              <Input
                id="toAccount"
                type="text"
                placeholder="**** **** **** 1234"
                value={transferForm.toAccount}
                onChange={(e) => setTransferForm({ ...transferForm, toAccount: e.target.value })}
                required
              />
            </div>
            <div>
              <Label htmlFor="amount">Amount</Label>
              <Input
                id="amount"
                type="number"
                step="0.01"
                min="0"
                placeholder="0.00"
                value={transferForm.amount}
                onChange={(e) => setTransferForm({ ...transferForm, amount: e.target.value })}
                required
              />
            </div>
            <div>
              <Label htmlFor="note">Note</Label>
              <Input
                id="note"
                type="text"
                placeholder="Payment for..."
                value={transferForm.note}
                onChange={(e) => setTransferForm({ ...transferForm, note: e.target.value })}
              />
            </div>
            {transferError && (
              <div className="p-2 rounded-lg bg-red-50 text-red-700 text-sm">{transferError}</div>
            )}
            <div className="flex gap-3 pt-4">
              <button
                type="button"
                onClick={() => setTransferModal(false)}
                className="flex-1 px-4 py-2 rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-100"
              >
                Cancel
              </button>
              <Button type="submit" disabled={transferLoading} size="medium">
                {transferLoading ? 'Sending...' : 'Confirm Transfer'}
              </Button>
            </div>
          </form>
        </div>
      </div>

      {/* Confirmation dialog */}
      <div
        className={confirmModal ? 'fixed inset-0 z-50 flex items-center justify-center p-4' : 'hidden'}
      >
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm" onClick={() => setConfirmModal(false)} />
        <div className="bg-white rounded-2xl shadow-card p-6 w-full max-w-md">
          <div className="w-12 h-12 rounded-full bg-teal-100 flex items-center justify-center mx-auto mb-4">
            <CheckCircle2 className="w-6 h-6 text-teal-600" aria-hidden="true" />
          </div>
          <h3 className="text-lg font-bold text-navy-900 mb-2">Transfer Confirmed</h3>
          <p className="text-sm text-slate-600 mb-6">Your simulated transfer has been processed.</p>
          <Button className="w-full" onClick={() => setConfirmModal(false)}>
            Done
          </Button>
        </div>
      </div>
    </div>
  )
}

/* Lucide SendIcon */
const SendIcon = (props) => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-5 h-5" {...props} aria-hidden="true">
    <line x1="22" y1="2" x2="11" y2="13" />
    <polygon points="22 2 15 22 11 13 2 9 22 2" />
  </svg>
)