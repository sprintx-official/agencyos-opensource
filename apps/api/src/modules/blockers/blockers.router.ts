import type { BlockerStatus } from '@prisma/client'
import { BD_ROLES } from '@agencyos/types'
import { Router, Response } from 'express'
import type { z } from 'zod'
import { authenticate, AuthRequest } from '../../shared/middleware/auth'
import { clientGate, type ClientGateRequest } from '../../shared/middleware/client-gate'
import { requireRole } from '../../shared/middleware/roles'
import { validate } from '../../shared/middleware/validate'
import {
  createBlockerSchema,
  updateBlockerSchema,
  updateBlockerStatusSchema,
  listBlockerQuerySchema,
  blockerStatsQuerySchema,
} from '@agencyos/validation'
import { withSignedAvatars } from '../../shared/middleware/sign-avatars'
import * as blockersService from './blockers.service'

export const blockersRouter = Router()

blockersRouter.use(authenticate)
blockersRouter.use(clientGate({ allow: 'both' }))

const SCOPE_DENIAL_RESPONSE: Record<
  | 'ASSIGNEE_REQUIRED'
  | 'INVALID_ASSIGNEE'
  | 'PROJECT_FORBIDDEN'
  | 'ACCOUNT_FORBIDDEN'
  | 'INVALID_DELIVERABLE'
  | 'DELIVERABLE_FORBIDDEN',
  { status: number; code: string; message: string }
> = {
  ASSIGNEE_REQUIRED: { status: 400, code: 'ASSIGNEE_REQUIRED', message: 'Assignee is required' },
  INVALID_ASSIGNEE: { status: 400, code: 'INVALID_ASSIGNEE', message: 'Assignee not found' },
  PROJECT_FORBIDDEN: {
    status: 403,
    code: 'FORBIDDEN',
    message: 'Cannot link blocker to this project',
  },
  ACCOUNT_FORBIDDEN: {
    status: 403,
    code: 'FORBIDDEN',
    message: 'Cannot link blocker to this account',
  },
  INVALID_DELIVERABLE: {
    status: 400,
    code: 'INVALID_DELIVERABLE',
    message: 'Deliverable not found',
  },
  DELIVERABLE_FORBIDDEN: {
    status: 403,
    code: 'FORBIDDEN',
    message: 'Cannot link blocker to this deliverable',
  },
}

blockersRouter.get(
  '/',
  validate(listBlockerQuerySchema, 'query'),
  async (req: AuthRequest, res: Response) => {
    const clientProjectIds = (req as ClientGateRequest).clientProjectIds ?? []
    const { blockers, pagination } = await blockersService.listBlockers(
      { userId: req.user!.userId, role: req.user!.role, clientProjectIds },
      req.query as unknown as z.infer<typeof listBlockerQuerySchema>,
    )
    res.json({ data: await withSignedAvatars(blockers), pagination })
  },
)

blockersRouter.get('/deliverable-options', async (req: AuthRequest, res: Response) => {
  const clientProjectIds = (req as ClientGateRequest).clientProjectIds ?? []
  const options = await blockersService.listBlockerDeliverableOptions({
    userId: req.user!.userId,
    role: req.user!.role,
    clientProjectIds,
  })
  res.json({ data: options })
})

blockersRouter.get(
  '/stats',
  validate(blockerStatsQuerySchema, 'query'),
  async (req: AuthRequest, res: Response) => {
    const clientProjectIds = (req as ClientGateRequest).clientProjectIds ?? []
    const stats = await blockersService.getBlockerStats(
      { userId: req.user!.userId, role: req.user!.role, clientProjectIds },
      req.query as unknown as z.infer<typeof blockerStatsQuerySchema>,
    )
    res.json({ data: stats })
  },
)

blockersRouter.get('/:id', async (req: AuthRequest, res: Response) => {
  const clientProjectIds = (req as ClientGateRequest).clientProjectIds ?? []
  const blocker = await blockersService.getBlockerById(
    { userId: req.user!.userId, role: req.user!.role, clientProjectIds },
    req.params.id as string,
  )
  if (!blocker) {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Blocker not found' } })
    return
  }
  res.json({ data: await withSignedAvatars(blocker) })
})

blockersRouter.post(
  '/',
  requireRole('OWNER', ...BD_ROLES, 'BUILDER', 'CLIENT'),
  validate(createBlockerSchema),
  async (req: AuthRequest, res: Response) => {
    const clientProjectIds = (req as ClientGateRequest).clientProjectIds ?? []
    if (req.user!.role === 'CLIENT' && !clientProjectIds.includes(req.body.projectId)) {
      res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Project not found' } })
      return
    }
    const { blocker, reason } = await blockersService.createBlocker(
      { userId: req.user!.userId, role: req.user!.role, clientProjectIds },
      req.body,
    )
    if (reason) {
      const r = SCOPE_DENIAL_RESPONSE[reason]
      res.status(r.status).json({ error: { code: r.code, message: r.message } })
      return
    }
    res.status(201).json({ data: await withSignedAvatars(blocker) })
  },
)

blockersRouter.put(
  '/:id',
  requireRole('OWNER', ...BD_ROLES, 'BUILDER', 'CLIENT'),
  validate(updateBlockerSchema),
  async (req: AuthRequest, res: Response) => {
    const clientProjectIds = (req as ClientGateRequest).clientProjectIds ?? []
    const { blocker, reason } = await blockersService.updateBlocker(
      { userId: req.user!.userId, role: req.user!.role, clientProjectIds },
      req.params.id as string,
      req.body,
    )
    if (reason === 'NOT_FOUND') {
      res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Blocker not found' } })
      return
    }
    if (reason === 'FORBIDDEN') {
      res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Cannot update this blocker' } })
      return
    }
    if (reason) {
      const r = SCOPE_DENIAL_RESPONSE[reason]
      res.status(r.status).json({ error: { code: r.code, message: r.message } })
      return
    }
    res.json({ data: await withSignedAvatars(blocker) })
  },
)

blockersRouter.patch(
  '/:id/status',
  requireRole('OWNER', ...BD_ROLES, 'BUILDER', 'CLIENT'),
  validate(updateBlockerStatusSchema),
  async (req: AuthRequest, res: Response) => {
    const clientProjectIds = (req as ClientGateRequest).clientProjectIds ?? []
    const { blocker, reason } = await blockersService.updateBlockerStatus(
      { userId: req.user!.userId, role: req.user!.role, clientProjectIds },
      req.params.id as string,
      req.body.status as BlockerStatus,
    )
    if (reason === 'NOT_FOUND') {
      res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Blocker not found' } })
      return
    }
    if (reason === 'FORBIDDEN') {
      res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Cannot update this blocker' } })
      return
    }
    res.json({ data: await withSignedAvatars(blocker) })
  },
)

blockersRouter.delete(
  '/:id',
  requireRole('OWNER', ...BD_ROLES, 'BUILDER', 'CLIENT'),
  async (req: AuthRequest, res: Response) => {
    const clientProjectIds = (req as ClientGateRequest).clientProjectIds ?? []
    const { reason } = await blockersService.deleteBlocker(
      { userId: req.user!.userId, role: req.user!.role, clientProjectIds },
      req.params.id as string,
    )
    if (reason === 'NOT_FOUND') {
      res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Blocker not found' } })
      return
    }
    res.json({ data: { message: 'Blocker deleted' } })
  },
)
