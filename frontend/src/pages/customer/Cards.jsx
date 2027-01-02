// =====================================================================
// BankSafe AI — Customer Card Management Page
// ---------------------------------------------------------------------
// Masked card information, status, block card request, transaction limit settings.
// Never displays full card numbers — only last 4 digits.
// =====================================================================

import { useState, useEffect } from 'react'
import { bankingApi } from '../../api'
import { useCurrency } from '../../context/CurrencyContext'
import { Card, Badge, Button, EmptyState, Input, Label, Modal, Spinner } from '../../components/ui'
import { VerificationApprovalModal } from '../../components/VerificationApprovalModal'
import { CreditCard, Shield, ShieldAlert, AlertCircle } from 'lucide-react'

export const Cards = () => {
  const { formatMoney } = useCurrency()
  const [cards, setCards] = useState([])
  const [loading, setLoading] = useState(true)
  const [blockModal, setBlockModal] = useState(null) // card id or null
  const [limitModal, setLimitModal] = useState(null)
  const [limitForm, setLimitForm] = useState({ dailyLimit: '' })
  const [message, setMessage] = useState('')
  const [approvalReq, setApprovalReq] = useState(null) // { operation, args, description, execute }

  useEffect(() => {
    const load = async () => {
      try {
        const data = await bankingApi.getCards()
        setCards(data)
      } catch (err) {
        console.error('Failed to load cards:', err)
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [])

  const handleBlock = (cardId) => {
    setBlockModal(null)
    setApprovalReq({
      operation: 'block_card',
      args: { cardId },
      title: 'Approve Card Block',
      description: 'Verify with OTP to issue a single-use approval to block this card.',
      execute: async (approvalId) => {
        const result = await bankingApi.blockCard(cardId, approvalId)
        setMessage(`Card ending in ${result.cardId.slice(-4)} has been blocked.`)
        setCards((prev) =>
          prev.map((c) => (c.id === cardId ? { ...c, status: result.status } : c))
        )
      }
    })
  }

  const handleUnblock = (cardId) => {
    setApprovalReq({
      operation: 'unblock_card',
      args: { cardId },
      title: 'Approve Card Unblock',
      description: 'Verify with OTP to issue a single-use approval to unblock this card.',
      execute: async (approvalId) => {
        const result = await bankingApi.unblockCard(cardId, approvalId)
        setMessage(`Card ending in ${result.cardId.slice(-4)} is now active again.`)
        setCards((prev) =>
          prev.map((c) => (c.id === cardId ? { ...c, status: result.status } : c))
        )
      }
    })
  }

  const handleLimitSave = (cardId) => {
    const parsedLimit = Number(limitForm.dailyLimit)
    if (!Number.isFinite(parsedLimit) || parsedLimit <= 0) {
      setMessage('Please enter a valid positive daily limit in INR.')
      return
    }
    const transactionLimitInPaise = Math.round(parsedLimit * 100)
    setLimitModal(null)
    setApprovalReq({
      operation: 'update_card_limit',
      args: { cardId, transactionLimitInPaise },
      title: 'Approve Limit Change',
      description: `Verify with OTP to update this card's daily limit to ${formatMoney(parsedLimit, { currency: 'INR' })}.`,
      execute: async (approvalId) => {
        const result = await bankingApi.setCardLimit(cardId, parsedLimit, approvalId)
        setMessage(`Daily limit updated to ${formatMoney(result.dailyLimit, { currency: 'INR' })}.`)
        setCards((prev) =>
          prev.map((c) => (c.id === cardId ? { ...c, dailyLimit: result.dailyLimit } : c))
        )
      }
    })
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold text-navy-900">Card Management</h2>
      </div>

      {message && (
        <div className="p-3 rounded-lg bg-teal-50 text-teal-700 text-sm mb-4">
          {message}
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center py-16">
          <Spinner className="h-10 w-10" />
        </div>
      ) : cards.length === 0 ? (
        <Card className="p-6">
          <EmptyState
            icon={CreditCard}
            title="No cards linked to this account yet"
            description='Run "npm run seed" in backend/ and sign in with a seeded demo customer (e.g. alice.demo@example.test) to view and manage simulated cards.'
          />
        </Card>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {cards.map((card) => (
            <Card key={card.id} className="p-5">
              <div className="flex items-start justify-between mb-4">
                <div>
                  <p className="text-xs font-medium text-slate-400 uppercase tracking-wider">
                    {card.type} {card.brand}
                  </p>
                  <h3 className="text-xl font-bold text-navy-900">
                    {card.cardholderName} &bull; {card.lastFour}
                  </h3>
                </div>
                <div className={`flex h-8 w-8 items-center justify-center rounded-full ${
                  card.status === 'Active' ? 'bg-teal-100 text-teal-600' : 'bg-red-100 text-red-600'
                }`}>
                  {card.status === 'Active' ? (
                    <Shield className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <ShieldAlert className="h-4 w-4" aria-hidden="true" />
                  )}
                </div>
              </div>

              <div className="space-y-3 mb-6">
                <div className="flex justify-between items-end">
                  <span className="text-xs font-mono text-navy-700 font-bold">
                    {card.cardNumberMasked}
                  </span>
                  <span className="text-sm text-slate-500">{card.expiryMasked}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm font-medium text-navy-800">Status</span>
                  <Badge variant={card.status === 'Active' ? 'success' : 'danger'}>
                    {card.status}
                  </Badge>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm font-medium text-navy-800">Daily Limit</span>
                  <span className="text-sm font-mono text-navy-700">
                    {formatMoney(card.dailyLimit)}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm font-medium text-navy-800">Used Today</span>
                  <span className="text-sm font-mono text-navy-700">
                    {formatMoney(card.dailyUsed)}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <Button
                  variant="secondary"
                  onClick={() => {
                    setLimitForm({ dailyLimit: card.dailyLimit.toString() })
                    setLimitModal(card.id)
                  }}
                  disabled={card.status !== 'Active'}
                >
                  Set Limit
                </Button>
                {card.status === 'Blocked' ? (
                  <Button
                    variant="success"
                    onClick={() => handleUnblock(card.id)}
                  >
                    Unblock Card
                  </Button>
                ) : (
                  <Button
                    variant="danger"
                    onClick={() => setBlockModal(card.id)}
                    disabled={card.status !== 'Active'}
                  >
                    Block Card
                  </Button>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Block card confirmation */}
      <Modal
        open={!!blockModal}
        onClose={() => setBlockModal(null)}
        title="Block Card?"
        maxWidth="max-w-md"
      >
        <div className="flex flex-col items-center text-center">
          <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-full bg-red-100">
            <AlertCircle className="h-5 w-5 text-red-600" aria-hidden="true" />
          </div>
          <p className="text-sm text-slate-600 mb-6">
            Blocking this card will prevent all transactions. This action requires secure
            confirmation and cannot be undone by chat.
          </p>
          <div className="flex w-full gap-3 justify-center">
            <Button variant="secondary" onClick={() => setBlockModal(null)}>
              Cancel
            </Button>
            <Button variant="danger" onClick={() => handleBlock(blockModal)}>
              Confirm Block
            </Button>
          </div>
        </div>
      </Modal>

      {/* Limit settings modal */}
      <Modal
        open={!!limitModal}
        onClose={() => setLimitModal(null)}
        title="Daily Transaction Limit"
        maxWidth="max-w-md"
      >
        <p className="text-sm text-slate-600 mb-6">
          Set a new daily spending limit for this card.
        </p>
        <div className="space-y-4">
          <div>
            <Label htmlFor="dailyLimit">New Daily Limit (INR)</Label>
            <Input
              id="dailyLimit"
              type="number"
              min="0"
              placeholder="e.g. 1000"
              value={limitForm.dailyLimit}
              onChange={(e) => setLimitForm({ ...limitForm, dailyLimit: e.target.value })}
              required
            />
          </div>
          <p className="text-xs text-slate-500">
            Limit changes require backend approval and are enforced by server-side banking rules.
          </p>
          <div className="flex gap-3 pt-4">
            <Button variant="secondary" onClick={() => setLimitModal(null)} className="flex-1">
              Cancel
            </Button>
            <Button variant="primary" onClick={() => handleLimitSave(limitModal)} className="flex-1">
              Save Limit
            </Button>
          </div>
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
            setMessage(err.message || 'Operation failed.')
          }
        }}
      />
    </div>
  )
}