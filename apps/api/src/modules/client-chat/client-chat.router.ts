import { Router, type Response } from 'express'
import { z } from 'zod'
import { authenticate, type AuthRequest } from '../../shared/middleware/auth'
import { clientGate } from '../../shared/middleware/client-gate'
import { requireRole } from '../../shared/middleware/roles'
import { validate } from '../../shared/middleware/validate'
import { logger } from '../../shared/lib/logger'
import {
  grantClientContact,
  listClientContacts,
  listClientConversations,
  revokeClientContact,
} from './client-chat.service'

const contactSchema = z.object({
  clientUserId: z.string().uuid(),
  teamUserId: z.string().uuid(),
})
const clientParamSchema = contactSchema.pick({ clientUserId: true })
const teamOnly = clientGate({ allow: 'team-only' })
const clientOnly = clientGate({ allow: 'client' })
const contactAdmin = [teamOnly, requireRole('OWNER', 'HR')]

export const clientChatRouter = Router()
clientChatRouter.use(authenticate)

clientChatRouter.get('/conversations', clientOnly, async (req: AuthRequest, res: Response) => {
  try {
    res.json({ data: await listClientConversations(req.user!.userId) })
  } catch (err) {
    logger.error({ err }, 'Failed to list client conversations')
    res.status(500).json({ error: { code: 'INTERNAL', message: 'Failed to load conversations' } })
  }
})

clientChatRouter.get(
  '/contacts/:clientUserId',
  ...contactAdmin,
  validate(clientParamSchema, 'params'),
  async (req: AuthRequest, res: Response) => {
    try {
      res.json({ data: await listClientContacts(req.params.clientUserId as string) })
    } catch (err) {
      logger.error({ err }, 'Failed to list client contacts')
      res.status(500).json({ error: { code: 'INTERNAL', message: 'Failed to load contacts' } })
    }
  },
)

clientChatRouter.post(
  '/contacts',
  ...contactAdmin,
  validate(contactSchema),
  async (req: AuthRequest, res: Response) => {
    try {
      const result = await grantClientContact(req.body)
      if (!result.ok) {
        res.status(400).json({ error: { code: 'BAD_REQUEST', message: result.message } })
        return
      }
      res.status(201).json({ data: result.contact })
    } catch (err) {
      logger.error({ err }, 'Failed to grant client contact')
      res.status(500).json({ error: { code: 'INTERNAL', message: 'Failed to grant contact' } })
    }
  },
)

clientChatRouter.delete(
  '/contacts/:clientUserId/:teamUserId',
  ...contactAdmin,
  validate(contactSchema, 'params'),
  async (req: AuthRequest, res: Response) => {
    try {
      await revokeClientContact({
        clientUserId: req.params.clientUserId as string,
        teamUserId: req.params.teamUserId as string,
      })
      res.status(204).send()
    } catch (err) {
      logger.error({ err }, 'Failed to revoke client contact')
      res.status(500).json({ error: { code: 'INTERNAL', message: 'Failed to revoke contact' } })
    }
  },
)
