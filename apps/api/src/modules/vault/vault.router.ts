import { Router, Response } from 'express'
import {
  createVaultEnvironmentSchema,
  updateVaultEnvironmentSchema,
  upsertVaultShareSchema,
  updateVaultShareSchema,
} from '@agencyos/validation'
import { authenticate, AuthRequest } from '../../shared/middleware/auth'
import { clientGate, type ClientGateRequest } from '../../shared/middleware/client-gate'
import { validate } from '../../shared/middleware/validate'
import { logger } from '../../shared/lib/logger'
import {
  listEnvironments,
  getEnvironmentOrThrow,
  createEnvironment,
  updateEnvironment,
  softDeleteEnvironment,
  upsertShare,
  removeShare,
  VaultAccessError,
} from './vault.service'

export const vaultRouter = Router()
vaultRouter.use(authenticate)
vaultRouter.use(clientGate({ allow: 'both' }))

function sendError(res: Response, err: unknown, fallback: string) {
  if (err instanceof VaultAccessError) {
    res.status(err.status).json({ error: { code: err.code, message: err.message } })
    return
  }
  logger.error(err, fallback)
  res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: fallback } })
}

vaultRouter.get('/environments', async (req: AuthRequest, res: Response) => {
  try {
    const { role, userId } = req.user!
    const clientProjectIds = (req as ClientGateRequest).clientProjectIds ?? []
    const { accountId, projectId } = req.query as {
      accountId?: string
      projectId?: string | 'null'
    }
    const projectFilter = projectId === 'null' ? null : projectId
    const data = await listEnvironments(
      { role, userId, clientProjectIds },
      { accountId, projectId: projectFilter as string | null | undefined },
    )
    res.json({ data })
  } catch (err) {
    sendError(res, err, 'Failed to list environments')
  }
})

vaultRouter.get('/environments/:id', async (req: AuthRequest, res: Response) => {
  try {
    const { role, userId } = req.user!
    const clientProjectIds = (req as ClientGateRequest).clientProjectIds ?? []
    const env = await getEnvironmentOrThrow(
      { role, userId, clientProjectIds },
      req.params.id as string,
    )
    res.json({ data: env })
  } catch (err) {
    sendError(res, err, 'Failed to fetch environment')
  }
})

vaultRouter.post(
  '/environments',
  validate(createVaultEnvironmentSchema),
  async (req: AuthRequest, res: Response) => {
    try {
      const { role, userId } = req.user!
      const clientProjectIds = (req as ClientGateRequest).clientProjectIds ?? []
      if (role === 'CLIENT' && !clientProjectIds.includes(req.body.projectId)) {
        res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Project not found' } })
        return
      }
      const body = req.body
      const env = await createEnvironment(
        { role, userId, clientProjectIds },
        {
          accountId: body.accountId,
          projectId: body.projectId || null,
          name: body.name,
          kind: body.kind,
          description: body.description,
          shareWithAllMembers: body.shareWithAllMembers,
        },
      )
      res.status(201).json({ data: env })
    } catch (err) {
      sendError(res, err, 'Failed to create environment')
    }
  },
)

vaultRouter.patch(
  '/environments/:id',
  validate(updateVaultEnvironmentSchema),
  async (req: AuthRequest, res: Response) => {
    try {
      const { role, userId } = req.user!
      const clientProjectIds = (req as ClientGateRequest).clientProjectIds ?? []
      const env = await updateEnvironment(
        { role, userId, clientProjectIds },
        req.params.id as string,
        req.body,
      )
      res.json({ data: env })
    } catch (err) {
      sendError(res, err, 'Failed to update environment')
    }
  },
)

vaultRouter.delete('/environments/:id', async (req: AuthRequest, res: Response) => {
  try {
    const { role, userId } = req.user!
    const clientProjectIds = (req as ClientGateRequest).clientProjectIds ?? []
    await softDeleteEnvironment({ role, userId, clientProjectIds }, req.params.id as string)
    res.json({ data: { success: true } })
  } catch (err) {
    sendError(res, err, 'Failed to delete environment')
  }
})

vaultRouter.post(
  '/environments/:id/shares',
  validate(upsertVaultShareSchema),
  async (req: AuthRequest, res: Response) => {
    if (req.user!.role === 'CLIENT') {
      res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Not allowed' } })
      return
    }
    try {
      const { role, userId } = req.user!
      const env = await upsertShare(
        { role, userId },
        req.params.id as string,
        req.body.userId,
        req.body.level,
      )
      res.status(201).json({ data: env })
    } catch (err) {
      sendError(res, err, 'Failed to share environment')
    }
  },
)

vaultRouter.patch(
  '/environments/:id/shares/:userId',
  validate(updateVaultShareSchema),
  async (req: AuthRequest, res: Response) => {
    if (req.user!.role === 'CLIENT') {
      res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Not allowed' } })
      return
    }
    try {
      const { role, userId } = req.user!
      const env = await upsertShare(
        { role, userId },
        req.params.id as string,
        req.params.userId as string,
        req.body.level,
      )
      res.json({ data: env })
    } catch (err) {
      sendError(res, err, 'Failed to update share')
    }
  },
)

vaultRouter.delete('/environments/:id/shares/:userId', async (req: AuthRequest, res: Response) => {
  if (req.user!.role === 'CLIENT') {
    res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Not allowed' } })
    return
  }
  try {
    const { role, userId } = req.user!
    const env = await removeShare(
      { role, userId },
      req.params.id as string,
      req.params.userId as string,
    )
    res.json({ data: env })
  } catch (err) {
    sendError(res, err, 'Failed to remove share')
  }
})
