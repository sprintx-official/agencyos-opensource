import { versionHistoryListQuerySchema } from '@agencyos/validation'
import { Router, type Response } from 'express'
import type { ClientGateRequest } from '../../shared/middleware/client-gate'
import { validate } from '../../shared/middleware/validate'
import {
  getVersionHistorySelection,
  listVersionHistory,
  restoreVersion,
  VersionHistoryServiceError,
} from '../version-history/version-history.service'
import { logger } from '../../shared/lib/logger'
import { canAccessDoc } from './docs.service'

export const documentHistoryRouter = Router({ mergeParams: true })

documentHistoryRouter.use(async (req: ClientGateRequest, res: Response, next) => {
  try {
    const access = await canAccessDoc(
      req.user!.userId,
      req.params.docId as string,
      req.user!.role,
      req.clientProjectIds,
    )
    if (!access.allowed) {
      res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Doc not found' } })
      return
    }
    if (access.permission === 'VIEW') {
      res.status(403).json({ error: { code: 'FORBIDDEN', message: 'No edit permission' } })
      return
    }
    next()
  } catch (error) {
    next(error)
  }
})

documentHistoryRouter.get(
  '/',
  validate(versionHistoryListQuerySchema, 'query'),
  async (req: ClientGateRequest, res: Response) => {
    try {
      const subject = { kind: 'DOCUMENT' as const, id: req.params.docId as string }
      res.json(await listVersionHistory(subject, versionHistoryListQuerySchema.parse(req.query)))
    } catch (error) {
      sendError(error, res)
    }
  },
)

documentHistoryRouter.get('/:revisionId', async (req: ClientGateRequest, res: Response) => {
  try {
    const subject = { kind: 'DOCUMENT' as const, id: req.params.docId as string }
    const data = await getVersionHistorySelection(subject, req.params.revisionId as string)
    res.json({ data })
  } catch (error) {
    sendError(error, res)
  }
})

documentHistoryRouter.post(
  '/:revisionId/restore',
  async (req: ClientGateRequest, res: Response) => {
    try {
      const data = await restoreVersion({
        subject: { kind: 'DOCUMENT', id: req.params.docId as string },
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
  logger.error({ err: error }, 'document history request failed')
  res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Version history failed' } })
}
