import { Router, Response } from 'express'
import { authenticate, AuthRequest } from '../../shared/middleware/auth'
import { clientGate } from '../../shared/middleware/client-gate'
import { requireRole } from '../../shared/middleware/roles'
import { validate } from '../../shared/middleware/validate'
import {
  createSalesChannelSchema,
  updateSalesChannelSchema,
  createChannelAnalyticsSchema,
  listSalesChannelsQuerySchema,
} from '@agencyos/validation'
import { channelAnalyticsRouter } from './channel-analytics.router'
import {
  createSalesChannel,
  deleteSalesChannel,
  getSalesChannel,
  listSalesChannels,
  updateSalesChannel,
  upsertChannelAnalytics,
} from './sales-channels.service'

export const salesChannelRouter = Router()

salesChannelRouter.use(authenticate)
salesChannelRouter.use(clientGate({ allow: 'team-only' }))
salesChannelRouter.use(requireRole('OWNER', 'BD', 'BD_MANAGER'))

salesChannelRouter.post(
  '/analytics',
  validate(createChannelAnalyticsSchema),
  async (req: AuthRequest, res: Response) => {
    const analytics = await upsertChannelAnalytics(req.user!, req.body)
    res.status(201).json({ data: analytics })
  },
)

salesChannelRouter.get(
  '/',
  validate(listSalesChannelsQuerySchema, 'query'),
  async (req: AuthRequest, res: Response) => {
    const { type, platform, status } = req.query as Record<string, string | undefined>
    res.json({ data: await listSalesChannels({ type, platform, status }) })
  },
)

salesChannelRouter.use('/:id/analytics', channelAnalyticsRouter)

salesChannelRouter.get('/:id', async (req: AuthRequest, res: Response) => {
  res.json({ data: await getSalesChannel(req.params.id as string) })
})

salesChannelRouter.post(
  '/',
  validate(createSalesChannelSchema),
  async (req: AuthRequest, res: Response) => {
    res.status(201).json({ data: await createSalesChannel(req.user!, req.body) })
  },
)

salesChannelRouter.put(
  '/:id',
  validate(updateSalesChannelSchema),
  async (req: AuthRequest, res: Response) => {
    res.json({ data: await updateSalesChannel(req.user!, req.params.id as string, req.body) })
  },
)

salesChannelRouter.delete('/:id', async (req: AuthRequest, res: Response) => {
  await deleteSalesChannel(req.params.id as string)
  res.json({ data: { message: 'Sales channel deleted' } })
})
