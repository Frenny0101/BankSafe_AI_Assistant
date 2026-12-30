// =====================================================================
// BankSafe AI — Customer AI Assistant Page
// ---------------------------------------------------------------------
// ChatGPT-style interface, conversation history, suggested questions,
// policy citations, tool operation status, verification-required messages,
// secure operation confirmation interface, loading and error states.
// =====================================================================

import { useState, useEffect } from 'react'
import { useAuth } from '../../context/AuthContext'
import { aiApi } from '../../api'
import { Card, Button, Input, Label, Badge, Alert, Modal, Spinner } from '../../components/ui'
import {
  Send,
  Shield,
  ShieldOff,
  CheckCircle2,
  AlertCircle,
  MessageSquare,
  X,
  Loader2
} from 'lucide-react'

// Simple typing indicator component
const TypingIndicator = () => (
  <div className="flex items-center gap-1 px-3 py-2 text-slate-500">
    <span className="typing-dot relative flex h-2 w-2 rounded-full bg-slate-400" />
    <span className="typing-dot relative flex h-2 w-2 rounded-full bg-slate-400" />
    <span className="typing-dot relative flex h-2 w-2 rounded-full bg-slate-400" />
  </div>
)

export const AIAssistant = () => {
  const [messages, setMessages] = useState([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [conversations, setConversations] = useState([])
  const [activeConversationId, setActiveConversationId] = useState(null)
  const [toolStatus, setToolStatus] = useState(null)
  const [verificationRequired, setVerificationRequired] = useState(false)
  const [pendingOperation, setPendingOperation] = useState(null)
  const [verificationCode, setVerificationCode] = useState('')
  const [showNewChat, setShowNewChat] = useState(false)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [error, setError] = useState('')

  // Load conversation history on mount
  useEffect(() => {
    aiApi.getConversations().then(setConversations).catch(console.error)
  }, [])

  // Load messages when active conversation changes
  useEffect(() => {
    if (activeConversationId) {
      const conv = conversations.find((c) => c.id === activeConversationId)
      if (conv) {
        setMessages(conv.messages)
      }
    } else {
      setMessages([])
    }
  }, [activeConversationId, conversations])

  const handleSend = async () => {
    if (!input.trim() || loading) return

    const userMessage = { role: 'user', content: input.trim() }
    setMessages((prev) => [...prev, userMessage])
    const text = input.trim()
    setInput('')
    setLoading(true)
    setError('')

    try {
      const response = await aiApi.sendMessage(text)
      setMessages((prev) => [...prev, { role: 'assistant', content: response.reply }])

      if (response.toolStatus && response.toolStatus !== 'none') {
        setToolStatus(response.toolStatus)
      }
      if (response.verificationRequired && response.proposedOperation) {
        setVerificationRequired(true)
        setPendingOperation(response.proposedOperation)
      }
      if (response.citations?.length) {
        // citations are embedded in the assistant message content already
      }
    } catch (err) {
      setError(err.message || 'Failed to get response.')
      setMessages((prev) => [...prev, { role: 'assistant', content: 'Sorry, something went wrong. Please try again.' }])
    } finally {
      setLoading(false)
    }
  }

  const handleConfirmOperation = async () => {
    if (!pendingOperation || !verificationCode.trim()) return

    setLoading(true)
    try {
      const result = await aiApi.confirmOperation(pendingOperation, verificationCode.trim())
      if (result.success) {
        setMessages((prev) => [
          ...prev,
          {
            role: 'assistant',
            content: `✅ Operation confirmed and executed: ${pendingOperation.label}`
          }
        ])
        setVerificationRequired(false)
        setPendingOperation(null)
        setVerificationCode('')
        setToolStatus('executed')
      }
    } catch (err) {
      setError(err.message || 'Verification failed.')
    } finally {
      setLoading(false)
    }
  }

  const startNewConversation = () => {
    setActiveConversationId(null)
    setShowNewChat(false)
    setSidebarOpen(false)
  }

  // Quick suggested questions
  const suggestedQuestions = [
    'How do I block a lost card?',
    'What is my daily transfer limit?',
    'How do I dispute a transaction?',
    'What is your policy on wire transfers?',
    'How do I update my email address?',
    'How do I set up account notifications?'
  ]

  return (
    <div className="flex h-full flex-col">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
        <div className="flex items-center gap-3">
          <button
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="lg:hidden p-2 rounded-lg hover:bg-slate-100"
            aria-label="Toggle conversation history"
          >
            <MessageSquare className="h-5 w-5" aria-hidden="true" />
          </button>
          <h3 className="text-lg font-bold text-navy-900">AI Banking Assistant</h3>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="info" className="hidden sm:inline-flex">
            Synthetic Demo
          </Badge>
          <Button variant="ghost" size="small" onClick={() => setShowNewChat(true)}>
            <span className="hidden sm:inline">New Chat</span>
          </Button>
        </div>
      </div>

      {/* Conversation sidebar (mobile drawer / lg sidebar) */}
      <div
        className={`fixed inset-y-0 left-0 z-40 w-72 bg-white shadow-xl transform transition-transform lg:relative lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
        aria-hidden={!sidebarOpen}
      >
        <div className="border-b border-slate-200 p-3">
          <h4 className="font-medium text-navy-800">Conversations</h4>
        </div>
        <div className="overflow-y-auto flex-1 p-3">
          <ul className="space-y-2">
            {conversations.map((conv) => (
              <li key={conv.id}>
                <button
                  onClick={() => {
                    setActiveConversationId(conv.id)
                    setSidebarOpen(false)
                  }}
                  className={`w-full text-left rounded-lg px-3 py-2 text-sm transition-colors ${
                    activeConversationId === conv.id
                      ? 'bg-navy-50 text-navy-700'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  <p className="font-medium truncate">{conv.title}</p>
                  <p className="text-xs text-slate-400">{conv.updatedAt}</p>
                </button>
              </li>
            ))}
            {conversations.length === 0 && (
              <li className="text-sm text-slate-500">No conversations yet.</li>
            )}
          </ul>
        </div>
        <div className="border-t border-slate-200 p-3">
          <Button variant="secondary" className="w-full" onClick={startNewConversation}>
            Start New Chat
          </Button>
        </div>
      </div>

      {/* Mobile sidebar backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/50 lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Chat messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.map((msg, idx) => (
          <div
            key={idx}
            className={`flex gap-3 ${
              msg.role === 'user' ? 'justify-end' : 'justify-start'
            }`}
          >
            <div
              className={`max-w-[75%] rounded-2xl px-4 py-2.5 ${
                msg.role === 'user'
                  ? 'bg-navy-600 text-white rounded-br-md'
                  : 'bg-slate-100 text-navy-900 rounded-bl-md'
              }`}
            >
              <p className="whitespace-pre-wrap">{msg.content}</p>
            </div>
          </div>
        ))}

        {loading && (
          <div className="flex justify-start">
            <div className="max-w-[75%] rounded-2xl bg-slate-100 px-4 py-2.5 rounded-bl-md">
              <TypingIndicator />
            </div>
          </div>
        )}

        {error && (
          <Alert variant="danger" icon={AlertCircle} className="max-w-[75%]">
            {error}
          </Alert>
        )}
      </div>

      {/* Tool status banner */}
      {toolStatus && toolStatus !== 'none' && (
        <div className="border-t border-slate-200 px-4 py-2">
          <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-slate-50 text-sm text-slate-600">
            <Shield className="h-4 w-4" aria-hidden="true" />
            <span>Tool status: {toolStatus.replace('_', ' ')}</span>
          </div>
        </div>
      )}

      {/* Verification required banner */}
      {verificationRequired && pendingOperation && (
        <div className="border-t border-slate-200 px-4 py-2">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 px-3 py-2 rounded-lg bg-navy-50 text-sm text-navy-700">
            <div className="flex items-center gap-2">
              <ShieldOff className="h-4 w-4" aria-hidden="true" />
              <span>Secure confirmation required: {pendingOperation.label}</span>
            </div>
            <div className="flex items-center gap-2">
              <Input
                type="password"
                placeholder="Enter code (123456)"
                value={verificationCode}
                onChange={(e) => setVerificationCode(e.target.value)}
                className="w-auto"
                maxLength={6}
              />
              <Button
                size="small"
                onClick={handleConfirmOperation}
                disabled={loading || !verificationCode.trim()}
              >
                {loading ? <Spinner className="h-4 w-4" /> : 'Confirm'}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Suggested questions (shown when no active conversation) */}
      {!activeConversationId && messages.length === 0 && (
        <div className="p-4 space-y-3 border-t border-slate-200">
          <p className="text-sm font-medium text-slate-600">Suggested questions</p>
          <div className="grid gap-2 sm:grid-cols-2">
            {suggestedQuestions.map((q) => (
              <Button
                key={q}
                variant="secondary"
                className="text-left justify-start h-auto py-3"
                onClick={() => {
                  setInput(q)
                  handleSend()
                }}
              >
                {q}
              </Button>
            ))}
          </div>
        </div>
      )}

      {/* Input area */}
      <div className="border-t border-slate-200 p-4">
        <div className="flex items-end gap-2">
          <div className="flex-1 relative">
            <Input
              type="text"
              placeholder="Type your message..."
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && (e.preventDefault(), handleSend())}
              disabled={loading}
              className="pr-12"
            />
          </div>
          <Button
            size="large"
            onClick={handleSend}
            disabled={loading || !input.trim()}
            aria-label="Send message"
          >
            <Send className="h-5 w-5" aria-hidden="true" />
          </Button>
        </div>
        <p className="mt-2 text-xs text-center text-slate-500">
          Replies are generated from policy documents. No real AI model is connected in Phase 1.
        </p>
      </div>
    </div>
  )
}