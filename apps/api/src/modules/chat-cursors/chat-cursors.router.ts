import { Router, Response } from 'express'
import { authenticate, AuthRequest } from '../../shared/middleware/auth'
import { validate } from '../../shared/middleware/validate'
import { requireConversationAccess } from '../../shared/lib/require-conversation-access'
import { logger } from '../../shared/lib/logger'
import { getIO } from '../../shared/socket'
import { advanceCursor, emitCursor, listCursorsFor } from './chat-cursors.service'
import { advanceCursorSchema } from './chat-cursors.schema'

export const chatCursorsRouter = Router()
chatCursorsRouter.use(authenticate)
const canRead = requireConversationAccess('read', { notFound404: true })

chatCursorsRouter.post(
  '/:id/cursor',
  canRead,
  validate(advanceCursorSchema),
  async (req: AuthRequest, res: Response) => {
    try {
      const conversationId = req.params.id as string
      const cursor = await advanceCursor({ userId: req.user!.userId, conversationId, ...req.body })
      if (cursor) emitCursor(getIO(), conversationId, cursor)
      res.json({ data: cursor })
    } catch (err) {
      logger.error(err, 'Failed to advance cursor')
      res.status(500).json({ error: { code: 'INTERNAL', message: 'Failed to advance cursor' } })
    }
  },
)

chatCursorsRouter.get('/:id/cursors', canRead, async (req: AuthRequest, res: Response) => {
  try {
    res.json({ data: await listCursorsFor(req.params.id as string) })
  } catch (err) {
    logger.error(err, 'Failed to list cursors')
    res.status(500).json({ error: { code: 'INTERNAL', message: 'Failed to list cursors' } })
  }
})
