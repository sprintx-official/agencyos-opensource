import { NextFunction, Request, Response, Router } from 'express'
import { authenticate, AuthRequest } from '../../shared/middleware/auth'
import { clientGate } from '../../shared/middleware/client-gate'
import { validate } from '../../shared/middleware/validate'
import { logger } from '../../shared/lib/logger'
import { requireConversationAccess } from '../../shared/lib/require-conversation-access'
import { registerConversationMessageRoutes } from '../../shared/lib/conversation-message-routes'
import { idParamSchema, idUserParamSchema } from '../../shared/lib/uuid-params'
import { assertChannelOwner } from './channels.access'
import { channelAvatarRouter } from './channels.avatar.router'
import { createChannelSchema, renameChannelSchema, addMembersSchema } from './channels.schema'
import {
  createChannel,
  renameChannel,
  archiveChannel,
  addMembers,
  removeMember,
  getChannel,
  getChannelMembersWithPresence,
} from './channels.service'

export const channelsRouter = Router()
channelsRouter.use(authenticate)
channelsRouter.use(channelAvatarRouter)
const teamOnly = clientGate({ allow: 'team-only' })

const requireChannelAccess = (mode: 'read' | 'write') =>
  requireConversationAccess(mode, { types: ['CHANNEL'], teamOnly: true })

function handleChannelError(err: unknown, res: Response, fallbackMsg: string) {
  const status = (err as Error & { status?: number }).status
  if (status === 403) {
    res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Channel owner only' } })
    return
  }
  if (status === 404) {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Channel not found' } })
    return
  }
  logger.error(err, fallbackMsg)
  res.status(500).json({ error: { code: 'INTERNAL', message: fallbackMsg } })
}

async function requireChannelOwner(req: Request, res: Response, next: NextFunction) {
  try {
    await assertChannelOwner((req as AuthRequest).user!.userId, req.params.id as string)
    next()
  } catch (err) {
    handleChannelError(err, res, 'Failed to authorize channel owner')
  }
}

channelsRouter.post('/', teamOnly, validate(createChannelSchema), async (req: AuthRequest, res) => {
  try {
    const channel = await createChannel(req.user!.userId, req.body)
    res.status(201).json({ data: channel })
  } catch (err) {
    logger.error(err, 'Failed to create channel')
    res.status(500).json({ error: { code: 'INTERNAL', message: 'Failed to create channel' } })
  }
})

channelsRouter.get(
  '/:id',
  validate(idParamSchema, 'params'),
  requireChannelAccess('read'),
  async (req, res) => {
    try {
      const channel = await getChannel(req.params.id as string)
      if (!channel) {
        res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Channel not found' } })
        return
      }
      res.json({ data: channel })
    } catch (err) {
      logger.error(err, 'Failed to load channel')
      res.status(500).json({ error: { code: 'INTERNAL', message: 'Failed to load channel' } })
    }
  },
)

channelsRouter.patch(
  '/:id',
  teamOnly,
  validate(idParamSchema, 'params'),
  validate(renameChannelSchema),
  requireChannelOwner,
  async (req, res) => {
    try {
      await renameChannel(req.params.id as string, req.body)
      res.json({ ok: true })
    } catch (err) {
      handleChannelError(err, res, 'Failed to rename channel')
    }
  },
)

channelsRouter.delete(
  '/:id',
  teamOnly,
  validate(idParamSchema, 'params'),
  requireChannelOwner,
  async (req, res) => {
    try {
      await archiveChannel(req.params.id as string)
      res.json({ ok: true })
    } catch (err) {
      handleChannelError(err, res, 'Failed to archive channel')
    }
  },
)

channelsRouter.post(
  '/:id/members',
  teamOnly,
  validate(idParamSchema, 'params'),
  validate(addMembersSchema),
  requireChannelOwner,
  async (req: AuthRequest, res) => {
    try {
      const result = await addMembers(req.params.id as string, req.user!.userId, req.body.memberIds)
      res.json({ data: result })
    } catch (err) {
      handleChannelError(err, res, 'Failed to add members')
    }
  },
)

channelsRouter.delete(
  '/:id/members/:userId',
  teamOnly,
  validate(idUserParamSchema, 'params'),
  requireChannelOwner,
  async (req, res) => {
    try {
      await removeMember(req.params.id as string, req.params.userId as string)
      res.json({ ok: true })
    } catch (err) {
      handleChannelError(err, res, 'Failed to remove member')
    }
  },
)

channelsRouter.get(
  '/:id/members',
  validate(idParamSchema, 'params'),
  requireChannelAccess('read'),
  async (req, res) => {
    try {
      res.json({ data: await getChannelMembersWithPresence(req.params.id as string) })
    } catch (err) {
      logger.error(err, 'Failed to list channel members')
      res.status(500).json({ error: { code: 'INTERNAL', message: 'Failed to load members' } })
    }
  },
)

registerConversationMessageRoutes(channelsRouter, {
  noun: 'channel',
  withReferences: true,
  prefix: '/:id',
  requireAccess: requireChannelAccess,
})
