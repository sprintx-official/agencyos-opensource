import type { NextFunction, Request, Response } from 'express'
import type { ConversationType } from '@prisma/client'
import type { AuthRequest } from '../middleware/auth'
import { logger } from './logger'
import { checkConversationAccess, type ConversationAccessMode } from './conversation-access'

interface Options {
  param?: string
  types?: ConversationType[]
  teamOnly?: boolean
  notFound404?: boolean
}

export function requireConversationAccess(mode: ConversationAccessMode, opts: Options = {}) {
  const { param = 'id', types, teamOnly = false, notFound404 = false } = opts
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const user = (req as AuthRequest).user!
    try {
      const conversationId = req.params[param] as string
      const access =
        teamOnly && user.role === 'CLIENT'
          ? null
          : await checkConversationAccess(user.userId, user.role, conversationId, mode)
      if (access && !access.ok && access.reason === 'not-found' && notFound404) {
        res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Conversation not found' } })
        return
      }
      if (!access?.ok || (types && !types.includes(access.conversation.type))) {
        res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Access denied' } })
        return
      }
      res.locals.conversationId = conversationId
      next()
    } catch (err) {
      logger.error(err, 'Failed to check conversation access')
      res.status(500).json({ error: { code: 'INTERNAL', message: 'Failed to check access' } })
    }
  }
}
