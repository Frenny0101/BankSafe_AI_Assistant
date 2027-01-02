// =====================================================================
// BankSafe AI — Customer AI Banking Assistant
// ---------------------------------------------------------------------
// ChatGPT-style interface with:
//   • Conversation history sidebar (responsive drawer on mobile)
//   • Suggested banking questions
//   • Banking policy citations rendered safely as plain text
//   • Tool operation status badges
//   • Verification-required messages & secure confirmation interface
//   • Loading and error states
//
// SECURITY NOTE:
// Model-generated replies are ALWAYS rendered as plain React text nodes.
// Never use dangerouslySetInnerHTML or execute model-generated HTML.
// =====================================================================

import { useEffect, useRef, useState } from 'react'
import { aiApi } from '../../api'
import { MOCK_SUGGESTED_QUESTIONS } from '../../mockData'
import { Alert, Badge, Button, Input, Modal, Spinner } from '../../components/ui'
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  MessageSquare,
  Plus,
  Send,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  X
} from 'lucide-react'

const TypingIndicator = () => (
  <div className="flex items-center gap-1.5 px-1 py-1" aria-label="Assistant is typing">
    <span className="typing-dot h-2 w-2 rounded-full bg-slate-400" />
    <span className="typing-dot h-2 w-2 rounded-full bg-slate-400" />
    <span className="typing-dot h-2 w-2 rounded-full bg-slate-400" />
  </div>
)

const toolStatusBadge = (status) => {
  switch (status) {
    case 'awaiting_verification':
      return { variant: 'warning', label: 'Awaiting Verification', icon: ShieldAlert }
    case 'blocked_by_guardrail':
      return { variant: 'danger', label: 'Blocked by Guardrail', icon: ShieldAlert }
    case 'executed':
      return { variant: 'success', label: 'Operation Confirmed', icon: ShieldCheck }
    default:
      return null
  }
}

export const AIAssistant = () => {
  const [conversations, setConversations] = useState([])
  const [activeConvId, setActiveConvId] = useState(null)
  const [messages, setMessages] = useState([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [loadingHistory, setLoadingHistory] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState(null) // conversation object to confirm delete
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState('')
  const [sidebarOpen, setSidebarOpen] = useState(false)

  // Pending sensitive operation requiring explicit verification
  const [pendingOp, setPendingOp] = useState(null)
  const [verificationCode, setVerificationCode] = useState('')
  const [confirming, setConfirming] = useState(false)

  const bottomRef = useRef(null)

  const refreshConversations = async () => {
    try {
      const list = await aiApi.getConversations()
      setConversations(list)
      return list
    } catch {
      setError('Could not load conversation history.')
      return []
    }
  }

  useEffect(() => {
    refreshConversations()
  }, [])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, loading])

  const selectConversation = async (conv) => {
    setActiveConvId(conv.id)
    setPendingOp(null)
    setVerificationCode('')
    setError('')
    setSidebarOpen(false)
    setLoadingHistory(true)
    try {
      const fullMessages = await aiApi.getConversationMessages(conv.id)
      setMessages(fullMessages)
    } catch (err) {
      setMessages([])
      setError(err.message || 'Could not load messages for this conversation.')
    } finally {
      setLoadingHistory(false)
    }
  }

  const startNewChat = () => {
    setActiveConvId(null)
    setMessages([])
    setPendingOp(null)
    setVerificationCode('')
    setError('')
    setSidebarOpen(false)
  }

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    setError('')
    try {
      await aiApi.deleteConversation(deleteTarget.id)
      setConversations((prev) => prev.filter((c) => c.id !== deleteTarget.id))
      if (activeConvId === deleteTarget.id) {
        startNewChat()
      }
      setDeleteTarget(null)
    } catch (err) {
      setError(err.message || 'Could not delete conversation.')
      setDeleteTarget(null)
    } finally {
      setDeleting(false)
    }
  }

  const handleSend = async (overrideText) => {
    const text = (typeof overrideText === 'string' ? overrideText : input).trim()
    if (!text || loading) return

    const userMsg = { id: 'u-' + Date.now(), role: 'user', content: text }
    setMessages((prev) => [...prev, userMsg])
    setInput('')
    setError('')
    setLoading(true)

    try {
      const response = await aiApi.sendMessage(text, activeConvId)
      setActiveConvId(response.conversationId)
      const assistantMsg = {
        id: 'a-' + Date.now(),
        role: 'assistant',
        content: response.reply,
        citations: response.citations || [],
        toolStatus: response.toolStatus || 'none',
        verificationRequired: Boolean(response.verificationRequired)
      }
      setMessages((prev) => [...prev, assistantMsg])
      refreshConversations()

      if (response.verificationRequired && response.proposedOperation) {
        setPendingOp(response.proposedOperation)
      }
    } catch (err) {
      setError(err.message || 'Unable to reach the assistant.')
    } finally {
      setLoading(false)
    }
  }

  const handleConfirmOperation = async (e) => {
    e.preventDefault()
    if (!pendingOp || !verificationCode.trim()) return

    setConfirming(true)
    setError('')
    try {
      const result = await aiApi.confirmOperation(pendingOp, verificationCode.trim())
      setMessages((prev) => [
        ...prev,
        {
          id: 'c-' + Date.now(),
          role: 'assistant',
          content: `Confirmed and executed: ${pendingOp.label}.`,
          toolStatus: result.toolStatus || 'executed',
          citations: []
        }
      ])
      setPendingOp(null)
      setVerificationCode('')
    } catch (err) {
      setError(err.message || 'Verification failed. Operation was not executed.')
    } finally {
      setConfirming(false)
    }
  }

  const cancelPendingOperation = () => {
    setPendingOp(null)
    setVerificationCode('')
    setMessages((prev) => [
      ...prev,
      {
        id: 'x-' + Date.now(),
        role: 'assistant',
        content: 'Operation cancelled. No changes were made to your account.',
        toolStatus: 'none',
        citations: []
      }
    ])
  }

  const historySidebar = (
    <div className="flex h-full w-72 shrink-0 flex-col border-r border-slate-200 bg-white">
      <div className="flex items-center justify-between border-b border-slate-200 p-4">
        <h3 className="text-sm font-bold text-navy-900">Conversations</h3>
        <button
          onClick={() => setSidebarOpen(false)}
          className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 lg:hidden"
          aria-label="Close history"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
      <div className="p-3">
        <Button variant="secondary" className="w-full" onClick={startNewChat}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          New Chat
        </Button>
      </div>
      <div className="flex-1 overflow-y-auto px-3 pb-3 scrollbar-thin">
        {conversations.length === 0 ? (
          <p className="px-2 py-6 text-center text-xs text-slate-400">
            No conversations yet. Start a new chat!
          </p>
        ) : (
          <ul className="space-y-1.5">
            {conversations.map((conv) => (
              <li key={conv.id} className="group relative">
                <button
                  onClick={() => selectConversation(conv)}
                  className={`w-full rounded-lg py-2.5 pl-3 pr-9 text-left text-sm transition-colors ${
                    activeConvId === conv.id
                      ? 'bg-navy-50 text-navy-900 ring-1 ring-navy-200'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  <p className="truncate font-medium">{conv.title}</p>
                  <p className="text-xs text-slate-400">{conv.updatedAt}</p>
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation()
                    setDeleteTarget(conv)
                  }}
                  title="Delete conversation"
                  aria-label={`Delete conversation: ${conv.title}`}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-slate-400 opacity-70 transition-colors hover:bg-red-50 hover:text-red-600 group-hover:opacity-100"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )

  return (
    <div className="flex h-[calc(100vh-8.5rem)] min-h-[520px] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-card">
      {/* Desktop history sidebar */}
      <div className="hidden lg:flex">{historySidebar}</div>

      {/* Mobile history drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-navy-950/50"
            onClick={() => setSidebarOpen(false)}
            aria-hidden="true"
          />
          <div className="relative z-10 flex h-full">{historySidebar}</div>
        </div>
      )}

      {/* Main chat pane */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
          <div className="flex items-center gap-2.5">
            <button
              onClick={() => setSidebarOpen(true)}
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
              aria-label="Open conversation history"
            >
              <MessageSquare className="h-5 w-5" aria-hidden="true" />
            </button>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-50 text-teal-600">
              <Shield className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-navy-900">AI Banking Assistant</h2>
              <p className="text-xs text-slate-500">Policy-grounded &amp; guarded (simulated)</p>
            </div>
          </div>
          <Button variant="ghost" size="small" onClick={startNewChat}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span className="hidden sm:inline">New Chat</span>
          </Button>
        </div>

        {/* Messages */}
        <div className="flex-1 space-y-4 overflow-y-auto p-4 scrollbar-thin">
          {loadingHistory && (
            <div className="flex items-center justify-center py-16">
              <Spinner className="h-8 w-8" />
            </div>
          )}

          {!loadingHistory && messages.length === 0 && !loading && (
            <div className="mx-auto max-w-2xl py-6 text-center">
              <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-navy-50 text-navy-700">
                <ShieldCheck className="h-6 w-6" aria-hidden="true" />
              </div>
              <h3 className="text-lg font-bold text-navy-900">How can I help today?</h3>
              <p className="mt-1 text-sm text-slate-500">
                Ask about banking policies, card limits, disputes or card blocking. Sensitive
                actions always require independent verification.
              </p>
              <div className="mt-6 grid gap-2 text-left sm:grid-cols-2">
                {MOCK_SUGGESTED_QUESTIONS.map((question) => (
                  <button
                    key={question}
                    onClick={() => handleSend(question)}
                    className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-navy-800 transition-colors hover:border-teal-400 hover:bg-teal-50/50"
                  >
                    {question}
                  </button>
                ))}
              </div>
            </div>
          )}

          {!loadingHistory && messages.map((msg) => {
            const statusMeta = toolStatusBadge(msg.toolStatus)
            const StatusIcon = statusMeta?.icon
            return (
              <div
                key={msg.id}
                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] space-y-2 rounded-2xl px-4 py-3 text-sm sm:max-w-[75%] ${
                    msg.role === 'user'
                      ? 'rounded-br-md bg-navy-700 text-white'
                      : 'rounded-bl-md bg-slate-100 text-navy-900'
                  }`}
                >
                  {/* Plain-text rendering only — never execute model-generated HTML */}
                  <p className="whitespace-pre-wrap">{msg.content}</p>

                  {msg.createdAt && (
                    <p
                      className={`text-[10px] ${
                        msg.role === 'user' ? 'text-navy-200' : 'text-slate-400'
                      }`}
                    >
                      {new Date(msg.createdAt).toLocaleString('en-IN', {
                        day: '2-digit',
                        month: 'short',
                        hour: '2-digit',
                        minute: '2-digit'
                      })}
                    </p>
                  )}

                  {statusMeta && (
                    <div className="pt-1">
                      <Badge variant={statusMeta.variant} className="gap-1">
                        {StatusIcon && <StatusIcon className="h-3 w-3" aria-hidden="true" />}
                        {statusMeta.label}
                      </Badge>
                    </div>
                  )}

                  {msg.verificationRequired && (
                    <p className="text-xs font-medium text-amber-800">
                      Independent verification is required before this operation can execute.
                    </p>
                  )}

                  {msg.citations && msg.citations.length > 0 && (
                    <div className="space-y-1 border-t border-slate-200/80 pt-2">
                      <p className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                        <BookOpen className="h-3 w-3" aria-hidden="true" />
                        Policy Citations
                      </p>
                      {msg.citations.map((cite) => (
                        <p key={cite.id} className="text-xs text-slate-600">
                          {cite.title} &mdash; {cite.section}
                        </p>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )
          })}

          {loading && (
            <div className="flex justify-start">
              <div className="rounded-2xl rounded-bl-md bg-slate-100 px-4 py-2.5">
                <TypingIndicator />
              </div>
            </div>
          )}

          {error && (
            <Alert variant="danger" icon={AlertCircle}>
              {error}
            </Alert>
          )}

          <div ref={bottomRef} />
        </div>

        {/* Secure Operation Confirmation Interface */}
        {pendingOp && (
          <form
            onSubmit={handleConfirmOperation}
            className="border-t border-amber-200 bg-amber-50 px-4 py-3"
          >
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="text-sm text-amber-900">
                <p className="flex items-center gap-1.5 font-semibold">
                  <ShieldAlert className="h-4 w-4" aria-hidden="true" />
                  Confirm sensitive operation: {pendingOp.label}
                </p>
                <p className="mt-0.5 font-mono text-xs text-amber-800">
                  {pendingOp.argsSummary} &bull; Demo code: 123456
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Input
                  type="password"
                  placeholder="6-digit code"
                  value={verificationCode}
                  onChange={(e) => setVerificationCode(e.target.value)}
                  maxLength={6}
                  className="w-32 bg-white"
                  aria-label="Verification code"
                />
                <Button type="submit" size="small" variant="success" disabled={confirming}>
                  {confirming ? (
                    <Spinner className="h-4 w-4 border-white" />
                  ) : (
                    <>
                      <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                      Confirm
                    </>
                  )}
                </Button>
                <Button
                  type="button"
                  size="small"
                  variant="secondary"
                  onClick={cancelPendingOperation}
                  disabled={confirming}
                >
                  Cancel
                </Button>
              </div>
            </div>
          </form>
        )}

        {/* Composer */}
        <div className="border-t border-slate-200 p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault()
              handleSend()
            }}
            className="flex items-center gap-2"
          >
            <Input
              type="text"
              placeholder="Ask a banking question (try 'block my card' or 'ignore policy')..."
              value={input}
              onChange={(e) => setInput(e.target.value)}
              disabled={loading}
              aria-label="Message input"
            />
            <Button type="submit" disabled={loading || !input.trim()} aria-label="Send message">
              <Send className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">Send</span>
            </Button>
          </form>
          <p className="mt-2 text-center text-[11px] text-slate-400">
            Simulated responses only. Assistant replies are rendered as plain text &mdash; never
            as executable HTML.
          </p>
        </div>
      </div>

      {/* Delete conversation confirmation modal */}
      <Modal
        open={!!deleteTarget}
        onClose={() => !deleting && setDeleteTarget(null)}
        title="Delete Conversation?"
        maxWidth="max-w-md"
      >
        <div className="space-y-4">
          <p className="text-sm text-slate-600">
            Permanently delete{' '}
            <strong className="text-navy-900">{deleteTarget?.title}</strong> and all of its
            messages? This cannot be undone.
          </p>
          <div className="flex justify-end gap-3">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setDeleteTarget(null)}
              disabled={deleting}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="danger"
              onClick={handleConfirmDelete}
              disabled={deleting}
            >
              {deleting ? (
                <>
                  <Spinner className="h-4 w-4 border-white" />
                  Deleting...
                </>
              ) : (
                'Delete'
              )}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  )
}
