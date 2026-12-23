import { Router, type Response } from 'express'
import { authenticate, type AuthRequest } from '../../shared/middleware/auth'
import { clientGate } from '../../shared/middleware/client-gate'
import { requireRole } from '../../shared/middleware/roles'
import {
  beginGitHubAuthorization,
  completeGitHubAuthorization,
  completeGitHubInstallation,
  disconnectGitHub,
  getGitHubConnection,
} from './github-connections.service'
import { getGitHubConfig } from './github.config'
import { githubRepositoryQuerySchema } from '@agencyos/validation'
import { validate } from '../../shared/middleware/validate'
import { listAvailableBranches, searchAvailableRepositories } from './project-repositories.service'
import { repositoryError } from './project-repositories.router'

export const githubConnectionsRouter = Router()

githubConnectionsRouter.get('/connection/callback', async (req, res) => {
  const config = getGitHubConfig()
  const fallback = `${config?.frontendUrl ?? process.env.FRONTEND_URL}/settings?github=failed&reason=authorization`
  if (!config || typeof req.query.state !== 'string' || typeof req.query.code !== 'string') {
    res.redirect(fallback)
    return
  }
  try {
    res.redirect(await completeGitHubAuthorization(req.query.state, req.query.code))
  } catch {
    res.redirect(fallback)
  }
})

githubConnectionsRouter.get('/connection/install/callback', async (req, res) => {
  const config = getGitHubConfig()
  const fallback = `${config?.frontendUrl ?? process.env.FRONTEND_URL}/settings?github=failed&reason=installation`
  const state = typeof req.query.state === 'string' ? req.query.state : null
  const installationId =
    typeof req.query.installation_id === 'string' && /^[1-9]\d*$/.test(req.query.installation_id)
      ? req.query.installation_id
      : null
  if (!config || !state || !installationId) {
    res.redirect(fallback)
    return
  }
  try {
    res.redirect(await completeGitHubInstallation(state, installationId))
  } catch {
    res.redirect(fallback)
  }
})

githubConnectionsRouter.use(authenticate)
githubConnectionsRouter.use(clientGate({ allow: 'team-only' }))
githubConnectionsRouter.use(requireRole('OWNER', 'BUILDER'))

githubConnectionsRouter.get('/connection', async (req: AuthRequest, res: Response) => {
  const enabled = getGitHubConfig() !== null
  res.json({
    data: {
      enabled,
      connection: enabled ? await getGitHubConnection(req.user!.userId) : null,
    },
  })
})

githubConnectionsRouter.post('/connection/authorize', async (req: AuthRequest, res: Response) => {
  if (!getGitHubConfig()) {
    res.status(503).json({
      error: { code: 'FEATURE_DISABLED', message: 'GitHub integration is disabled' },
    })
    return
  }
  res.json({ data: await beginGitHubAuthorization(req.user!.userId) })
})

githubConnectionsRouter.delete('/connection', async (req: AuthRequest, res: Response) => {
  if (!getGitHubConfig()) {
    res.status(503).json({
      error: { code: 'FEATURE_DISABLED', message: 'GitHub integration is disabled' },
    })
    return
  }
  await disconnectGitHub(req.user!.userId)
  res.status(204).end()
})

githubConnectionsRouter.get(
  '/repositories',
  validate(githubRepositoryQuerySchema, 'query'),
  async (req: AuthRequest, res: Response) => {
    try {
      const result = await searchAvailableRepositories({
        userId: req.user!.userId,
        query: req.query.query as string | undefined,
        cursor: req.query.cursor as string | undefined,
        limit: Number(req.query.limit),
      })
      res.json({
        data: result.repositories,
        pagination: { nextCursor: result.nextCursor },
      })
    } catch (error) {
      repositoryError(res, error)
    }
  },
)

githubConnectionsRouter.get(
  '/repositories/:repositoryId/branches',
  async (req: AuthRequest, res: Response) => {
    const installationId = req.query.installationId
    if (typeof installationId !== 'string' || !/^[1-9]\d*$/.test(installationId)) {
      res.status(400).json({
        error: { code: 'VALIDATION_ERROR', message: 'Invalid GitHub installation ID' },
      })
      return
    }
    try {
      res.json({
        data: await listAvailableBranches(
          req.user!.userId,
          installationId,
          String(req.params.repositoryId),
          typeof req.query.query === 'string' ? req.query.query : undefined,
        ),
      })
    } catch (error) {
      repositoryError(res, error)
    }
  },
)
