import { Router, Response } from 'express'
import type { z } from 'zod'
import { validate } from '../../shared/middleware/validate'
import { authenticate, AuthRequest } from '../../shared/middleware/auth'
import { clientGate } from '../../shared/middleware/client-gate'
import { logger } from '../../shared/lib/logger'
import { conversationMediaQuerySchema } from './conversation-media.schema'
import { getConversationMediaForCaller } from './conversation-media.service'

export const conversationMediaRouter = Router()
conversationMediaRouter.use(authenticate)
conversationMediaRouter.use(clientGate({ allow: 'team-only' }))

conversationMediaRouter.get(
  '/:id/media',
  validate(conversationMediaQuerySchema, 'query'),
  async (req: AuthRequest, res: Response) => {
    try {
      const id = req.params.id as string
      const query = req.query as unknown as z.infer<typeof conversationMediaQuerySchema>

      const result = await getConversationMediaForCaller({
        callerId: req.user!.userId,
        callerRole: req.user!.role,
        conversationId: id,
        ...query,
      })

      if (!result.ok) {
        if (result.status === 404) {
          res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Conversation not found' } })
        } else {
          res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Access denied' } })
        }
        return
      }

      res.json(result.data)
    } catch (err) {
      logger.error(err, 'Failed to fetch conversation media')
      res.status(500).json({ error: { code: 'INTERNAL', message: 'Failed to fetch media' } })
    }
  },
)
