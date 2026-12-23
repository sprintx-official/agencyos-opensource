import { Router, Response } from 'express'
import { z } from 'zod'
import { authenticate, AuthRequest } from '../../shared/middleware/auth'
import { clientGate, type ClientGateRequest } from '../../shared/middleware/client-gate'
import { validate } from '../../shared/middleware/validate'
import {
  createCredentialSchema,
  updateCredentialSchema,
  bulkCreateCredentialSchema,
  upsertCredentialShareSchema,
  updateCredentialShareSchema,
} from '@agencyos/validation'
import { logger } from '../../shared/lib/logger'
import { validatedQuery } from '../_shared/validated-query'
import { VaultAccessError } from '../vault/vault.service'
import {
  bulkCreateCredentials,
  createCredential,
  deleteCredential,
  listCredentials,
  updateCredential,
  upsertCredentialShare,
  removeCredentialShare,
} from './credentials.service'

const listCredentialsQuerySchema = z.object({
  accountId: z.string().optional(),
  projectId: z.string().optional(),
  environmentId: z.string().optional(),
})

export const credentialsRouter = Router()
credentialsRouter.use(authenticate)
credentialsRouter.use(clientGate({ allow: 'both' }))

const teamOnly = clientGate({ allow: 'team-only' })

function authCtx(req: AuthRequest) {
  const { role, userId } = req.user!
  return { role, userId, clientProjectIds: (req as ClientGateRequest).clientProjectIds ?? [] }
}

function sendError(res: Response, err: unknown, fallback: string) {
  if (err instanceof VaultAccessError) {
    res.status(err.status).json({ error: { code: err.code, message: err.message } })
    return
  }
  logger.error(err, fallback)
  res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: fallback } })
}

credentialsRouter.get(
  '/',
  validate(listCredentialsQuerySchema, 'query'),
  async (req: AuthRequest, res: Response) => {
    try {
      const data = await listCredentials(
        authCtx(req),
        validatedQuery(req, listCredentialsQuerySchema),
      )
      res.json({ data })
    } catch (err) {
      sendError(res, err, 'Failed to fetch credentials')
    }
  },
)

credentialsRouter.post(
  '/',
  validate(createCredentialSchema),
  async (req: AuthRequest, res: Response) => {
    try {
      res.status(201).json({ data: await createCredential(authCtx(req), req.body) })
    } catch (err) {
      sendError(res, err, 'Failed to create credential')
    }
  },
)

credentialsRouter.post(
  '/bulk',
  validate(bulkCreateCredentialSchema),
  async (req: AuthRequest, res: Response) => {
    try {
      const { environmentId, items } = req.body as z.infer<typeof bulkCreateCredentialSchema>
      res
        .status(201)
        .json({ data: await bulkCreateCredentials(authCtx(req), environmentId, items) })
    } catch (err) {
      sendError(res, err, 'Failed to create credentials')
    }
  },
)

credentialsRouter.patch(
  '/:id',
  validate(updateCredentialSchema),
  async (req: AuthRequest, res: Response) => {
    try {
      res.json({ data: await updateCredential(authCtx(req), req.params.id as string, req.body) })
    } catch (err) {
      sendError(res, err, 'Failed to update credential')
    }
  },
)

credentialsRouter.delete('/:id', async (req: AuthRequest, res: Response) => {
  try {
    await deleteCredential(authCtx(req), req.params.id as string)
    res.json({ data: { success: true } })
  } catch (err) {
    sendError(res, err, 'Failed to delete credential')
  }
})

credentialsRouter.post(
  '/:id/shares',
  teamOnly,
  validate(upsertCredentialShareSchema),
  async (req: AuthRequest, res: Response) => {
    try {
      const { role, userId } = req.user!
      const cred = await upsertCredentialShare(
        { role, userId },
        req.params.id as string,
        req.body.userId,
        req.body.level,
      )
      res.status(201).json({ data: cred })
    } catch (err) {
      sendError(res, err, 'Failed to share credential')
    }
  },
)

credentialsRouter.patch(
  '/:id/shares/:userId',
  teamOnly,
  validate(updateCredentialShareSchema),
  async (req: AuthRequest, res: Response) => {
    try {
      const { role, userId } = req.user!
      const cred = await upsertCredentialShare(
        { role, userId },
        req.params.id as string,
        req.params.userId as string,
        req.body.level,
      )
      res.json({ data: cred })
    } catch (err) {
      sendError(res, err, 'Failed to update share')
    }
  },
)

credentialsRouter.delete(
  '/:id/shares/:userId',
  teamOnly,
  async (req: AuthRequest, res: Response) => {
    try {
      const { role, userId } = req.user!
      const cred = await removeCredentialShare(
        { role, userId },
        req.params.id as string,
        req.params.userId as string,
      )
      res.json({ data: cred })
    } catch (err) {
      sendError(res, err, 'Failed to remove share')
    }
  },
)
