import { Router } from 'express'
import { z } from 'zod'
import { authenticate, AuthRequest } from '../../shared/middleware/auth'
import { validate } from '../../shared/middleware/validate'
import { logger } from '../../shared/lib/logger'
import { requireConversationAccess } from '../../shared/lib/require-conversation-access'
import { registerConversationMessageRoutes } from '../../shared/lib/conversation-message-routes'
import { idParamSchema } from '../../shared/lib/uuid-params'
import { canClientMessageTeamMember } from '../client-chat/client-chat-access.service'
import { findOrCreateDm, getDm } from './dms.service'

const dmsRouter = Router()
dmsRouter.use(authenticate)

const STATUS_CODE: Record<number, string> = {
  400: 'BAD_REQUEST',
  403: 'FORBIDDEN',
  404: 'NOT_FOUND',
}

const withUserParamSchema = z.object({ userId: z.string().uuid() })

const requireDmAccess = (mode: 'read' | 'write') =>
  requireConversationAccess(mode, { types: ['DIRECT'] })

dmsRouter.post(
  '/with/:userId',
  validate(withUserParamSchema, 'params'),
  async (req: AuthRequest, res) => {
    try {
      const callerId = req.user!.userId
      const otherUserId = req.params.userId as string
      if (
        req.user!.role === 'CLIENT' &&
        !(await canClientMessageTeamMember(callerId, otherUserId))
      ) {
        res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Contact is not approved' } })
        return
      }
      res.json({ data: await findOrCreateDm(callerId, otherUserId) })
    } catch (err) {
      const e = err as Error & { status?: number }
      if (e.status) {
        const code = STATUS_CODE[e.status] ?? 'BAD_REQUEST'
        res.status(e.status).json({ error: { code, message: e.message } })
        return
      }
      logger.error(err, 'Failed to find or create DM')
      res.status(500).json({ error: { code: 'INTERNAL', message: 'Failed to find or create DM' } })
    }
  },
)

dmsRouter.get(
  '/:id',
  validate(idParamSchema, 'params'),
  requireDmAccess('read'),
  async (req, res) => {
    try {
      const dm = await getDm(req.params.id as string)
      if (!dm) {
        res.status(404).json({ error: { code: 'NOT_FOUND', message: 'DM not found' } })
        return
      }
      res.json({ data: dm })
    } catch (err) {
      logger.error(err, 'Failed to get DM')
      res.status(500).json({ error: { code: 'INTERNAL', message: 'Failed to get DM' } })
    }
  },
)

registerConversationMessageRoutes(dmsRouter, {
  noun: 'DM',
  withReferences: true,
  prefix: '/:id',
  requireAccess: requireDmAccess,
})

export default dmsRouter
