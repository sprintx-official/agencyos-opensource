import { Router, Response } from 'express'
import { BD_ROLES } from '@agencyos/types'
import { AuthRequest } from '../../shared/middleware/auth'
import { requireRole } from '../../shared/middleware/roles'
import { validate } from '../../shared/middleware/validate'
import { updateImportedMessageSchema, addImportedMessageSchema } from '@agencyos/validation'
import type { z } from 'zod'
import { badRequest, notFound } from '../../shared/lib/http-error'
import { ConversationType } from '@prisma/client'
import * as convService from './import.conversations-service'
import { updateImportedMessage, addImportedMessage } from './import.message-service'
import { errorFromTable, messagesQuerySchema } from './import.router-schemas'

export const importMessagesRouter = Router()

importMessagesRouter.get(
  '/conversations/:id/messages/pinned',
  async (req: AuthRequest, res: Response) => {
    const { role, userId } = req.user!
    const conversationId = req.params.id as string
    const conversation = await convService.getConversationWithAuth(conversationId, role, userId)
    if (!conversation) throw notFound('Conversation not found')
    res.json({ data: await convService.getPinnedMessages(conversationId) })
  },
)

importMessagesRouter.get(
  '/conversations/:id/messages',
  validate(messagesQuerySchema, 'query'),
  async (req: AuthRequest, res: Response) => {
    const { role, userId } = req.user!
    const conversationId = req.params.id as string
    const conversation = await convService.getConversationWithAuth(conversationId, role, userId)
    if (!conversation) throw notFound('Conversation not found')
    const { cursor, cursorId, direction, limit } = req.query as unknown as z.infer<
      typeof messagesQuerySchema
    >
    const result = await convService.getConversationMessages({
      conversationId,
      cursor,
      cursorId,
      direction,
      limit,
    })
    res.json({ data: result })
  },
)

const UPDATE_MESSAGE_ERRORS: Record<string, [number, string, string]> = {
  NOT_FOUND: [404, 'NOT_FOUND', 'Message not found'],
  NOT_IMPORTED: [400, 'INVALID_INPUT', 'Only imported messages can be edited'],
  EMPTY_CONTENT: [400, 'INVALID_INPUT', 'Content cannot be empty'],
  INVALID_SENDER_TYPE: [400, 'INVALID_INPUT', 'Invalid senderType'],
  INVALID_SENT_AT: [400, 'INVALID_INPUT', 'sentAt must be a valid ISO 8601 date'],
  INVALID_MESSAGE_TYPE: [400, 'INVALID_INPUT', 'Invalid messageType'],
  NO_FIELDS: [400, 'INVALID_INPUT', 'No fields to update'],
  STALE_MESSAGE: [409, 'STALE_MESSAGE', 'Message changed. Reload and try again.'],
}

const ADD_MESSAGE_ERRORS: Record<string, [number, string, string]> = {
  NOT_FOUND: [404, 'NOT_FOUND', 'Imported conversation not found'],
  INVALID_TYPE: [400, 'INVALID_INPUT', 'Invalid messageType'],
  CONTENT_REQUIRED: [400, 'INVALID_INPUT', 'Content required for TEXT/NOTE'],
  SYSTEM_CARD_REQUIRED: [400, 'INVALID_INPUT', 'SYSTEM messages require systemCardType'],
  INVALID_SENDER_TYPE: [400, 'INVALID_INPUT', 'Invalid senderType'],
  CLIENT_CONTACT_REQUIRED: [400, 'INVALID_INPUT', 'accountContactId required'],
  INVALID_SENT_AT: [400, 'INVALID_INPUT', 'sentAt must be a valid ISO 8601 date'],
}

importMessagesRouter.patch(
  '/messages/:id',
  requireRole('OWNER', ...BD_ROLES),
  validate(updateImportedMessageSchema),
  async (req: AuthRequest, res: Response) => {
    const result = await updateImportedMessage(req.params.id as string, req.user!.userId, req.body)
    if ('error' in result) throw errorFromTable(UPDATE_MESSAGE_ERRORS, result.error)
    res.json({ data: result.data })
  },
)

importMessagesRouter.delete(
  '/messages/:id',
  requireRole('OWNER', ...BD_ROLES),
  async (req: AuthRequest, res: Response) => {
    const messageId = req.params.id as string
    const message = await convService.findImportedMessage(messageId)
    if (!message) throw notFound('Message not found')
    if (message.conversation.type !== ConversationType.IMPORTED) {
      throw badRequest('INVALID_INPUT', 'Only imported messages can be deleted')
    }
    await convService.softDeleteMessage(messageId, message.conversationId)
    res.json({ data: { message: 'Message deleted' } })
  },
)

importMessagesRouter.post(
  '/conversations/:id/messages',
  requireRole('OWNER', ...BD_ROLES),
  validate(addImportedMessageSchema),
  async (req: AuthRequest, res: Response) => {
    const result = await addImportedMessage(req.params.id as string, {
      ...req.body,
      currentUserId: req.user!.userId,
    })
    if ('error' in result) throw errorFromTable(ADD_MESSAGE_ERRORS, result.error)
    res.status(201).json({ data: result.data })
  },
)
