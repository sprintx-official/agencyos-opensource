import { Router, type Response } from 'express'
import { authenticate, type AuthRequest } from '../../shared/middleware/auth'
import { clientGate } from '../../shared/middleware/client-gate'
import { validate } from '../../shared/middleware/validate'
import { logger } from '../../shared/lib/logger'
import { updateConversationSettingsSchema } from './conversation-settings.schema'
import {
  getConversationSettings,
  updateConversationSettings,
} from './conversation-settings.service'

export const conversationSettingsRouter = Router()
conversationSettingsRouter.use(authenticate)
conversationSettingsRouter.use(clientGate({ allow: 'team-only' }))

function handleError(err: unknown, res: Response, conversationId: string): void {
  const error = err as Error & { status?: number }
  if (error.status === 403 || error.status === 404) {
    res.status(error.status).json({
      error: {
        code: error.status === 403 ? 'FORBIDDEN' : 'NOT_FOUND',
        message: error.message,
      },
    })
    return
  }
  logger.error({ err, conversationId }, 'conversation settings request failed')
  res.status(500).json({
    error: { code: 'INTERNAL', message: 'Failed to load conversation settings' },
  })
}

conversationSettingsRouter.get('/:conversationId', async (req: AuthRequest, res: Response) => {
  const conversationId = req.params.conversationId as string
  try {
    const data = await getConversationSettings(conversationId, req.user!.userId, req.user!.role)
    res.json({ data })
  } catch (err) {
    handleError(err, res, conversationId)
  }
})

conversationSettingsRouter.patch(
  '/:conversationId',
  validate(updateConversationSettingsSchema),
  async (req: AuthRequest, res: Response) => {
    const conversationId = req.params.conversationId as string
    try {
      const data = await updateConversationSettings(
        conversationId,
        req.user!.userId,
        req.user!.role,
        req.body,
      )
      res.json({ data })
    } catch (err) {
      handleError(err, res, conversationId)
    }
  },
)
