// =====================================================================
// BankSafe AI — Customer Transactions Page
// ---------------------------------------------------------------------
// Transaction history, search/filter, transaction details dialog,
// simulated money transfer form and confirmation dialog.
// =====================================================================

import { useEffect, useState } from 'react'
import { bankingApi } from '../../api'
import {
  SUPPORTED_CURRENCIES,
  convertAmount,
  formatCurrencyValue,
  useCurrency
} from '../../context/CurrencyContext'
import {
  Alert,
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  Label,
  Modal,
  Select,
  Spinner
} from '../../components/ui'
import { VerificationApprovalModal } from '../../components/VerificationApprovalModal'
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Search,
  Send
} from 'lucide-react'

const CATEGORIES = [
  'all',
  'Groceries',
  'Transport',
  'Entertainment',
  'Health',
  'Dining',
  'Income',
  'Transfer'
]

export const Transactions = () => {
  const { formatMoney } = useCurrency()
  const [transactions, setTransactions] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [search, setSearch] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('all')
  const [selectedTxn, setSelectedTxn] = useState(null)

  const [transferOpen, setTransferOpen] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [lastRef, setLastRef] = useState('')
  const [transferForm, setTransferForm] = useState({
    toAccount: '',
    amount: '',
    inputCurrency: 'INR',
    note: ''
  })
  const [transferError, setTransferError] = useState('')
  const [transferLoading, setTransferLoading] = useState(false)
  const [approvalReq, setApprovalReq] = useState(null)

  const loadTransactions = async () => {
    try {
      const data = await bankingApi.getTransactions()
      setTransactions(data)
    } catch (err) {
      setLoadError(err.message || 'Failed to load transactions.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadTransactions()
  }, [])

  const filtered = transactions
    .filter((txn) => {
      const q = search.toLowerCase()
      const matchesSearch =
        txn.merchant.toLowerCase().includes(q) ||
        txn.category.toLowerCase().includes(q) ||
        txn.location.toLowerCase().includes(q)
      const matchesCategory = categoryFilter === 'all' || txn.category === categoryFilter
      return matchesSearch && matchesCategory
    })
    .sort((a, b) => new Date(b.date) - new Date(a.date))

  const handleTransfer = async (e) => {
    e.preventDefault()
    setTransferError('')
    setTransferLoading(true)
    try {
      const amountInInr =
        transferForm.inputCurrency === 'INR'
          ? transferForm.amount
          : convertAmount(transferForm.amount, transferForm.inputCurrency, 'INR').toFixed(2)
      const result = await bankingApi.transfer({
        toAccount: transferForm.toAccount,
        amount: amountInInr,
        note: transferForm.note
      })
      setLastRef(result.reference)
      setTransferOpen(false)
      setConfirmOpen(true)
      setTransferForm({ toAccount: '', amount: '', inputCurrency: 'INR', note: '' })
      await loadTransactions()
    } catch (err) {
      if (err.message && err.message.toLowerCase().includes('approval is required')) {
        try {
          const accounts = await bankingApi.getAccounts()
          const sourceAccount = accounts[0]
          if (!sourceAccount) {
            setTransferError('No active source account found.')
            return
          }
          const amountInInr =
            transferForm.inputCurrency === 'INR'
              ? transferForm.amount
              : convertAmount(transferForm.amount, transferForm.inputCurrency, 'INR').toFixed(2)
          const amountInPaise = Math.round(Number(amountInInr) * 100)
          const toAccount = transferForm.toAccount.trim()
          const note = transferForm.note

          setTransferOpen(false)
          setApprovalReq({
            operation: 'transfer_funds',
            args: {
              fromAccountId: sourceAccount.id,
              toAccountNumber: toAccount,
              amountInPaise
            },
            title: 'Approve Transfer',
            description: `Verify with OTP to approve sending ${formatMoney(amountInInr, { currency: 'INR' })} to ${toAccount}.`,
            execute: async (approvalId) => {
              const res = await bankingApi.transfer({
                fromAccountId: sourceAccount.id,
                toAccount,
                amount: amountInInr,
                note,
                approvalId
              })
              setLastRef(res.reference)
              setConfirmOpen(true)
              setTransferForm({ toAccount: '', amount: '', inputCurrency: 'INR', note: '' })
              await loadTransactions()
            }
          })
          return
        } catch (prepErr) {
          setTransferError(prepErr.message || 'Could not start approval flow.')
          return
        }
      }
      setTransferError(err.message || 'Transfer failed.')
    } finally {
      setTransferLoading(false)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Spinner className="h-10 w-10" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold text-navy-900">Transactions</h2>
          <p className="text-sm text-slate-500">
            Search, filter, inspect details or simulate a transfer
          </p>
        </div>
        <Button onClick={() => setTransferOpen(true)}>
          <Send className="h-4 w-4" aria-hidden="true" />
          New Transfer
        </Button>
      </div>

      {loadError && (
        <Alert variant="danger" icon={AlertCircle}>
          {loadError}
        </Alert>
      )}

      {/* Search & Filter bar */}
      <div className="grid gap-4 md:grid-cols-3">
        <div className="relative">
          <Search
            className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <Input
            type="text"
            placeholder="Search merchant, category or location..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        <Select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          aria-label="Filter by category"
        >
          {CATEGORIES.map((cat) => (
            <option key={cat} value={cat}>
              {cat === 'all' ? 'All Categories' : cat}
            </option>
          ))}
        </Select>
        <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-600">
          <Clock className="h-4 w-4 text-slate-400" aria-hidden="true" />
          <span>
            {filtered.length} transaction{filtered.length !== 1 ? 's' : ''}
          </span>
        </div>
      </div>

      {/* Table */}
      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50">
              <tr className="text-slate-500">
                <th className="px-4 py-3 text-xs font-medium uppercase tracking-wider">Date</th>
                <th className="px-4 py-3 text-xs font-medium uppercase tracking-wider">Merchant</th>
                <th className="px-4 py-3 text-xs font-medium uppercase tracking-wider">Category</th>
                <th className="px-4 py-3 text-right text-xs font-medium uppercase tracking-wider">
                  Amount
                </th>
                <th className="px-4 py-3 text-xs font-medium uppercase tracking-wider">Status</th>
                <th className="px-4 py-3 text-xs font-medium uppercase tracking-wider">Action</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((txn) => (
                <tr key={txn.id} className="border-t border-slate-100 hover:bg-slate-50">
                  <td className="whitespace-nowrap px-4 py-3 text-slate-600">{txn.date}</td>
                  <td className="px-4 py-3 font-medium text-navy-900">{txn.merchant}</td>
                  <td className="px-4 py-3 text-slate-600">{txn.category}</td>
                  <td
                    className={`whitespace-nowrap px-4 py-3 text-right font-semibold ${
                      txn.type === 'credit' ? 'text-teal-700' : 'text-navy-900'
                    }`}
                  >
                    {formatMoney(txn.type === 'credit' ? Math.abs(txn.amount) : -Math.abs(txn.amount), {
                      signed: true
                    })}
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant="success">{txn.status}</Badge>
                  </td>
                  <td className="px-4 py-3">
                    <button
                      onClick={() => setSelectedTxn(txn)}
                      className="text-xs font-medium text-navy-600 underline decoration-slate-300 hover:text-navy-800"
                    >
                      Details
                    </button>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={6}>
                    <EmptyState
                      icon={Search}
                      title="No transactions found"
                      description="Try clearing your search or choosing a different category."
                    />
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Transaction Details Modal */}
      <Modal
        open={!!selectedTxn}
        onClose={() => setSelectedTxn(null)}
        title="Transaction Details"
      >
        {selectedTxn && (
          <div className="space-y-4">
            <div className="rounded-xl bg-slate-50 p-4 text-center">
              <p className="text-xs uppercase tracking-wider text-slate-500">
                {selectedTxn.category}
              </p>
              <p
                className={`mt-1 text-2xl font-bold ${
                  selectedTxn.type === 'credit' ? 'text-teal-700' : 'text-navy-900'
                }`}
              >
                {formatMoney(
                  selectedTxn.type === 'credit'
                    ? Math.abs(selectedTxn.amount)
                    : -Math.abs(selectedTxn.amount),
                  { signed: true }
                )}
              </p>
              <p className="mt-1 text-sm font-medium text-navy-800">{selectedTxn.merchant}</p>
            </div>
            <dl className="space-y-2.5 text-sm">
              <div className="flex justify-between">
                <dt className="text-slate-500">Transaction ID</dt>
                <dd className="font-mono text-navy-900">{selectedTxn.id}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Date</dt>
                <dd className="text-navy-900">{selectedTxn.date}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Type</dt>
                <dd className="capitalize text-navy-900">{selectedTxn.type}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Location / Note</dt>
                <dd className="text-right text-navy-900">{selectedTxn.location}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Status</dt>
                <dd>
                  <Badge variant="success">{selectedTxn.status}</Badge>
                </dd>
              </div>
            </dl>
            <div className="flex justify-end pt-2">
              <Button variant="secondary" onClick={() => setSelectedTxn(null)}>
                Close
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Simulated Transfer Form Modal */}
      <Modal
        open={transferOpen}
        onClose={() => {
          setTransferOpen(false)
          setTransferError('')
        }}
        title="Simulated Money Transfer"
      >
        <form onSubmit={handleTransfer} className="space-y-4">
          <p className="text-sm text-slate-500">
            This is a simulated transfer using synthetic data. No real funds move.
          </p>
          {transferError && (
            <Alert variant="danger" icon={AlertCircle}>
              {transferError}
            </Alert>
          )}
          <div>
            <Label htmlFor="toAccount">Recipient Account</Label>
            <Input
              id="toAccount"
              type="text"
              placeholder="e.g. BSF00010002 (seeded demo account)"
              value={transferForm.toAccount}
              onChange={(e) => setTransferForm({ ...transferForm, toAccount: e.target.value })}
              required
            />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2">
              <Label htmlFor="transferAmount">
                Amount ({transferForm.inputCurrency})
              </Label>
              <Input
                id="transferAmount"
                type="number"
                step="0.01"
                min="0.01"
                placeholder="0.00"
                value={transferForm.amount}
                onChange={(e) => setTransferForm({ ...transferForm, amount: e.target.value })}
                required
              />
            </div>
            <div>
              <Label htmlFor="transferCurrency">Currency</Label>
              <Select
                id="transferCurrency"
                value={transferForm.inputCurrency}
                onChange={(e) =>
                  setTransferForm({ ...transferForm, inputCurrency: e.target.value })
                }
              >
                {SUPPORTED_CURRENCIES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.code}
                  </option>
                ))}
              </Select>
            </div>
          </div>
          {transferForm.inputCurrency !== 'INR' && Number(transferForm.amount) > 0 && (
            <p className="rounded-lg bg-teal-50 px-3 py-2 text-xs text-teal-800">
              Converted estimate sent to backend:{' '}
              <strong>
                {formatCurrencyValue(
                  convertAmount(transferForm.amount, transferForm.inputCurrency, 'INR'),
                  'INR',
                  { sourceCode: 'INR' }
                )}
              </strong>{' '}
              (simulated reference rate; ledger settles in INR paise).
            </p>
          )}
          <div>
            <Label htmlFor="transferNote">Note (optional)</Label>
            <Input
              id="transferNote"
              type="text"
              placeholder="Rent, dinner split, etc."
              value={transferForm.note}
              onChange={(e) => setTransferForm({ ...transferForm, note: e.target.value })}
            />
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setTransferOpen(false)}
              disabled={transferLoading}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={transferLoading}>
              {transferLoading ? (
                <>
                  <Spinner className="h-4 w-4 border-white" />
                  Processing...
                </>
              ) : (
                'Confirm Transfer'
              )}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Transfer Confirmation Dialog */}
      <Modal
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        title="Transfer Confirmed"
      >
        <div className="flex flex-col items-center text-center">
          <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-teal-100">
            <CheckCircle2 className="h-6 w-6 text-teal-600" aria-hidden="true" />
          </div>
          <p className="text-sm text-slate-600">
            Your simulated transfer has been recorded in the demo ledger.
          </p>
          {lastRef && (
            <p className="mt-2 rounded-lg bg-slate-50 px-3 py-1.5 font-mono text-xs text-navy-800">
              Reference: {lastRef}
            </p>
          )}
          <Button className="mt-6 w-full" onClick={() => setConfirmOpen(false)}>
            Done
          </Button>
        </div>
      </Modal>

      {/* Verification & Bound Operation Approval Modal */}
      <VerificationApprovalModal
        open={!!approvalReq}
        title={approvalReq?.title}
        description={approvalReq?.description}
        operation={approvalReq?.operation}
        args={approvalReq?.args}
        onClose={() => setApprovalReq(null)}
        onApproved={async (approvalId) => {
          const req = approvalReq
          setApprovalReq(null)
          try {
            await req.execute(approvalId)
          } catch (err) {
            setTransferError(err.message || 'Transfer failed.')
            setTransferOpen(true)
          }
        }}
      />
    </div>
  )
}
