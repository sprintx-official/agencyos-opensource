import { Router, Response } from 'express'
import { authenticate, AuthRequest } from '../../shared/middleware/auth'
import { clientGate } from '../../shared/middleware/client-gate'
import { validate } from '../../shared/middleware/validate'
import {
  listNotifications,
  markAllRead,
  markConversationRead,
  markRead,
} from './notifications.service'
import { markConversationReadBodySchema } from './mark-read.schema'
import { subscribeBodySchema, unsubscribeBodySchema } from './push-subscribe.schema'
import { subscribe, unsubscribe } from './push-subscribe.service'
import { notificationListQuerySchema } from './notifications-list.schema'

export const notificationRouter = Router()
notificationRouter.use(authenticate)
notificationRouter.use(clientGate({ allow: 'both' }))

notificationRouter.get(
  '/',
  validate(notificationListQuerySchema, 'query'),
  async (req: AuthRequest, res: Response) => {
    res.json(await listNotifications(req.user!.userId, req.query as never))
  },
)

notificationRouter.patch('/read-all', async (req: AuthRequest, res: Response) => {
  await markAllRead(req.user!.userId)
  res.json({ ok: true })
})

notificationRouter.patch(
  '/conversations/:id/read',
  validate(markConversationReadBodySchema),
  async (req: AuthRequest, res: Response) => {
    await markConversationRead(
      req.user!.userId,
      req.user!.role,
      req.params.id as string,
      req.body.throughSeq,
    )
    res.json({ ok: true })
  },
)

notificationRouter.patch('/:id/read', async (req: AuthRequest, res: Response) => {
  await markRead(req.user!.userId, req.params.id as string)
  res.json({ ok: true })
})

notificationRouter.post(
  '/push/subscribe',
  validate(subscribeBodySchema),
  async (req: AuthRequest, res: Response) => {
    await subscribe(req.user!.userId, req.body)
    res.json({ ok: true })
  },
)

notificationRouter.delete(
  '/push/subscribe',
  validate(unsubscribeBodySchema),
  async (req: AuthRequest, res: Response) => {
    await unsubscribe(req.user!.userId, req.body)
    res.json({ ok: true })
  },
)
