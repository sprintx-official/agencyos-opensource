import { Router, Response } from 'express'
import { authenticate, AuthRequest } from '../../shared/middleware/auth'
import { clientGate } from '../../shared/middleware/client-gate'
import { logger } from '../../shared/lib/logger'
import { listPinned, pin, unpin } from './pinned-conversations.service'

export const pinnedConversationsRouter = Router()
pinnedConversationsRouter.use(authenticate)
pinnedConversationsRouter.use(clientGate({ allow: 'team-only' }))

pinnedConversationsRouter.get('/', async (req: AuthRequest, res: Response) => {
  try {
    const ids = await listPinned(req.user!.userId)
    res.json({ data: ids })
  } catch (err) {
    logger.error(err, 'Failed to list pinned conversations')
    res.status(500).json({ error: { code: 'INTERNAL', message: 'Failed to list pinned' } })
  }
})

pinnedConversationsRouter.post('/:conversationId', async (req: AuthRequest, res: Response) => {
  try {
    const cid = req.params.conversationId as string
    const ok = await pin(req.user!.userId, req.user!.role, cid)
    if (!ok) {
      res
        .status(403)
        .json({ error: { code: 'FORBIDDEN', message: 'Cannot pin this conversation' } })
      return
    }
    res.json({ ok: true })
  } catch (err) {
    logger.error(err, 'Failed to pin conversation')
    res.status(500).json({ error: { code: 'INTERNAL', message: 'Failed to pin' } })
  }
})

pinnedConversationsRouter.delete('/:conversationId', async (req: AuthRequest, res: Response) => {
  try {
    await unpin(req.user!.userId, req.params.conversationId as string)
    res.json({ ok: true })
  } catch (err) {
    logger.error(err, 'Failed to unpin conversation')
    res.status(500).json({ error: { code: 'INTERNAL', message: 'Failed to unpin' } })
  }
})
