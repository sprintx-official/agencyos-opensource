import { Router, type Response } from 'express'
import { createProjectRepositorySchema, updateProjectRepositorySchema } from '@agencyos/validation'
import { authenticate, type AuthRequest } from '../../shared/middleware/auth'
import { clientGate } from '../../shared/middleware/client-gate'
import { validate } from '../../shared/middleware/validate'
import {
  canConfigureProjectRepositories,
  canViewProjectRepositories,
} from './project-repositories.access'
import {
  createProjectRepository,
  GitHubRepositoryError,
  listMappedRepositoryBranches,
  listProjectRepositories,
  removeProjectRepository,
  testProjectRepository,
  updateProjectRepositoryBranch,
} from './project-repositories.service'
import { getGitHubConfig } from './github.config'

export const projectRepositoriesRouter = Router({ mergeParams: true })

projectRepositoriesRouter.use(authenticate)
projectRepositoriesRouter.use(clientGate({ allow: 'team-only' }))
projectRepositoriesRouter.use((req, res, next) => {
  if (getGitHubConfig()) {
    next()
    return
  }
  // The project page always asks for the list, so "not configured" is a normal answer to it.
  if (req.method === 'GET' && req.path === '/') {
    res.json({ data: [], meta: { enabled: false } })
    return
  }
  res.status(503).json({
    error: { code: 'FEATURE_DISABLED', message: 'GitHub integration is disabled' },
  })
})

projectRepositoriesRouter.get('/', async (req: AuthRequest, res: Response) => {
  const projectId = String(req.params.projectId)
  if (!(await canViewProjectRepositories(actor(req), projectId))) {
    forbidden(res)
    return
  }
  res.json({ data: await listProjectRepositories(projectId) })
})

projectRepositoriesRouter.get('/:mappingId/branches', async (req: AuthRequest, res: Response) => {
  const projectId = String(req.params.projectId)
  if (!(await canConfigureProjectRepositories(actor(req), projectId))) {
    forbidden(res)
    return
  }
  try {
    res.json({
      data: await listMappedRepositoryBranches(
        projectId,
        String(req.params.mappingId),
        typeof req.query.query === 'string' ? req.query.query : undefined,
      ),
    })
  } catch (error) {
    repositoryError(res, error)
  }
})

projectRepositoriesRouter.post(
  '/',
  validate(createProjectRepositorySchema),
  async (req: AuthRequest, res: Response) => {
    const projectId = String(req.params.projectId)
    if (!(await canConfigureProjectRepositories(actor(req), projectId))) {
      forbidden(res)
      return
    }
    try {
      const mapping = await createProjectRepository({
        projectId,
        userId: req.user!.userId,
        ...req.body,
      })
      res.status(201).json({ data: mapping })
    } catch (error) {
      repositoryError(res, error)
    }
  },
)

projectRepositoriesRouter.patch(
  '/:mappingId',
  validate(updateProjectRepositorySchema),
  async (req: AuthRequest, res: Response) => {
    const projectId = String(req.params.projectId)
    if (!(await canConfigureProjectRepositories(actor(req), projectId))) {
      forbidden(res)
      return
    }
    try {
      res.json({
        data: await updateProjectRepositoryBranch({
          projectId,
          mappingId: String(req.params.mappingId),
          userId: req.user!.userId,
          configuredBranch: req.body.configuredBranch,
        }),
      })
    } catch (error) {
      repositoryError(res, error)
    }
  },
)

projectRepositoriesRouter.delete('/:mappingId', async (req: AuthRequest, res: Response) => {
  const projectId = String(req.params.projectId)
  if (!(await canConfigureProjectRepositories(actor(req), projectId))) {
    forbidden(res)
    return
  }
  try {
    await removeProjectRepository(projectId, String(req.params.mappingId), req.user!.userId)
    res.status(204).end()
  } catch (error) {
    repositoryError(res, error)
  }
})

projectRepositoriesRouter.post('/:mappingId/test', async (req: AuthRequest, res: Response) => {
  const projectId = String(req.params.projectId)
  if (!(await canConfigureProjectRepositories(actor(req), projectId))) {
    forbidden(res)
    return
  }
  try {
    res.json({
      data: await testProjectRepository(projectId, String(req.params.mappingId)),
    })
  } catch (error) {
    repositoryError(res, error)
  }
})

function actor(req: AuthRequest) {
  return { userId: req.user!.userId, role: req.user!.role }
}

function forbidden(res: Response) {
  res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Insufficient permissions' } })
}

export function repositoryError(res: Response, error: unknown) {
  if (error instanceof GitHubRepositoryError) {
    res.status(error.status).json({ error: { code: error.code, message: error.code } })
    return
  }
  res.status(502).json({
    error: { code: 'GITHUB_UNAVAILABLE', message: 'GitHub is temporarily unavailable' },
  })
}
