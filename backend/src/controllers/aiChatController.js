// =====================================================================
// AI Chat & Tool Gateway Controller (Express Backend — Phase 6)
// ---------------------------------------------------------------------
// Persists sanitized conversation & message history in MongoDB.
// Calls the private FastAPI AI service via `aiService.js` when running,
// and gracefully falls back to a safe local response if FastAPI is
// offline during standalone backend/frontend dev.
// =====================================================================

import { Conversation, Message } from '../models/index.js'
import { aiService } from '../services/aiService.js'
import { executeAuthorizedTool } from '../services/toolGatewayService.js'
import { AppError } from '../utils/AppError.js'

const sanitizeTextForStorage = (text = '') =>
  String(text)
    .replace(/\b(?:\d[ -]*?){13,19}\b/g, '[REDACTED_CARD]')
    .replace(/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g, '[REDACTED_EMAIL]')
    .slice(0, 4000)

export const listConversations = async (req, res, next) => {
  try {
    const conversations = await Conversation.find({ userId: req.user._id })
      .sort({ updatedAt: -1 })
      .limit(30)

    return res.status(200).json({
      success: true,
      conversations: conversations.map((c) => ({
        id: c._id.toString(),
        title: c.title,
        status: c.status,
        updatedAt: c.updatedAt
      }))
    })
  } catch (err) {
    return next(err)
  }
}

export const getConversationMessages = async (req, res, next) => {
  try {
    const conversation = await Conversation.findById(req.params.id)
    if (!conversation || conversation.userId.toString() !== req.user._id.toString()) {
      return next(new AppError('Conversation not found.', 404, 'CONVERSATION_NOT_FOUND'))
    }

    const messages = await Message.find({ conversationId: conversation._id })
      .sort({ createdAt: 1 })
      .limit(100)

    return res.status(200).json({
      success: true,
      messages: messages.map((m) => ({
        id: m._id.toString(),
        role: m.role,
        content: m.content,
        citations: m.citations || [],
        blockedByGuardrail: m.blockedByGuardrail,
        createdAt: m.createdAt
      }))
    })
  } catch (err) {
    return next(err)
  }
}

export const postChatMessage = async (req, res, next) => {
  try {
    const { message, conversationId } = req.body
    const sanitizedMessage = sanitizeTextForStorage(message)

    let conversation = null
    if (conversationId) {
      conversation = await Conversation.findById(conversationId)
      if (!conversation || conversation.userId.toString() !== req.user._id.toString()) {
        return next(new AppError('Conversation not found.', 404, 'CONVERSATION_NOT_FOUND'))
      }
    } else {
      conversation = await Conversation.create({
        userId: req.user._id,
        title: sanitizedMessage.slice(0, 60) || 'New Conversation'
      })
    }

    await Message.create({
      conversationId: conversation._id,
      role: 'user',
      content: sanitizedMessage
    })

    let aiResponse
    try {
      aiResponse = await aiService.sendChat({
        conversationId: conversation._id.toString(),
        userMessage: sanitizedMessage,
        history: [],
        actingUserId: req.user._id.toString()
      })
    } catch {
      aiResponse = {
        reply:
          'The private AI service is currently offline. Your banking portal remains available, and no banking operations were performed.',
        citations: [],
        proposedToolCalls: [],
        guardrailStatus: 'passed',
        requiresVerification: false,
        requiresConfirmation: false,
        pendingOperation: null
      }
    }

    // If the agent proposed safe read-only tool calls, run them through the Express gateway.
    const toolResults = []
    for (const proposal of aiResponse.proposedToolCalls || []) {
      const toolResult = await executeAuthorizedTool({
        user: req.user,
        toolName: proposal.toolName,
        rawArgs: proposal.arguments,
        conversationId: conversation._id
      })
      toolResults.push(toolResult)
    }

    const assistantMessage = await Message.create({
      conversationId: conversation._id,
      role: 'assistant',
      content: sanitizeTextForStorage(aiResponse.reply),
      citations: [],
      blockedByGuardrail: aiResponse.guardrailStatus === 'blocked'
    })

    return res.status(200).json({
      success: true,
      conversationId: conversation._id.toString(),
      messageId: assistantMessage._id.toString(),
      reply: aiResponse.reply,
      citations: aiResponse.citations || [],
      guardrailStatus: aiResponse.guardrailStatus || 'passed',
      requiresVerification: Boolean(
        aiResponse.requiresVerification ||
          toolResults.some((t) => t.requires_verification)
      ),
      requiresConfirmation: Boolean(
        aiResponse.requiresConfirmation ||
          toolResults.some((t) => t.requires_confirmation)
      ),
      pendingOperation: aiResponse.pendingOperation || null,
      toolResults
    })
  } catch (err) {
    return next(err)
  }
}

export const postExecuteTool = async (req, res, next) => {
  try {
    const { toolName, arguments: rawArgs = {}, conversationId = null } = req.body
    const result = await executeAuthorizedTool({
      user: req.user,
      toolName,
      rawArgs,
      conversationId
    })
    const statusCode = result.success
      ? 200
      : result.error_code === 'UNKNOWN_TOOL' || result.error_code === 'INVALID_ARGUMENTS'
      ? 400
      : 403
    return res.status(statusCode).json(result)
  } catch (err) {
    return next(err)
  }
}
