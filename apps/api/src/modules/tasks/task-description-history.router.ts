import { versionHistoryListQuerySchema } from '@agencyos/validation'
import { Router, type Response } from 'express'
import type { AuthRequest } from '../../shared/middleware/auth'
import { logger } from '../../shared/lib/logger'
import { validate } from '../../shared/middleware/validate'
import {
  getVersionHistorySelection,
  listVersionHistory,
  restoreVersion,
  VersionHistoryServiceError,
} from '../version-history/version-history.service'
import { canWriteTask, findAccessibleTask } from './tasks.service'

export const taskDescriptionHistoryRouter = Router({ mergeParams: true })

taskDescriptionHistoryRouter.use(async (req: AuthRequest, res: Response, next) => {
  try {
    const context = { userId: req.user!.userId, role: req.user!.role }
    const task = await findAccessibleTask(context, req.params.id as string)
    if (!task) {
      res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Task not found' } })
      return
    }
    if (!(await canWriteTask(context, task))) {
      res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Task is read-only' } })
      return
    }
    next()
  } catch (error) {
    next(error)
  }
})

taskDescriptionHistoryRouter.get(
  '/',
  validate(versionHistoryListQuerySchema, 'query'),
  async (req: AuthRequest, res: Response) => {
    try {
      const subject = { kind: 'TASK_DESCRIPTION' as const, id: req.params.id as string }
      res.json(await listVersionHistory(subject, versionHistoryListQuerySchema.parse(req.query)))
    } catch (error) {
      sendError(error, res)
    }
  },
)

taskDescriptionHistoryRouter.get('/:revisionId', async (req: AuthRequest, res: Response) => {
  try {
    const subject = { kind: 'TASK_DESCRIPTION' as const, id: req.params.id as string }
    const data = await getVersionHistorySelection(subject, req.params.revisionId as string)
    res.json({ data })
  } catch (error) {
    sendError(error, res)
  }
})

taskDescriptionHistoryRouter.post(
  '/:revisionId/restore',
  async (req: AuthRequest, res: Response) => {
    try {
      const data = await restoreVersion({
        subject: { kind: 'TASK_DESCRIPTION', id: req.params.id as string },
        revisionId: req.params.revisionId as string,
        actorId: req.user!.userId,
      })
      res.json({ data })
    } catch (error) {
      sendError(error, res)
    }
  },
)

function sendError(error: unknown, res: Response): void {
  if (error instanceof VersionHistoryServiceError && error.code === 'NOT_FOUND') {
    res.status(404).json({ error: { code: error.code, message: error.message } })
    return
  }
  logger.error({ err: error }, 'task description history request failed')
  res.status(500).json({ error: { code: 'INTERNAL', message: 'Version history failed' } })
}
