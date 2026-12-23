import { Router, type Response, type NextFunction } from 'express'
import type { z } from 'zod'
import { backfillSchema, searchFilesSchema } from '@agencyos/validation'
import { authenticate, type AuthRequest } from '../../shared/middleware/auth'
import { clientGate } from '../../shared/middleware/client-gate'
import { validate } from '../../shared/middleware/validate'
import { logger } from '../../shared/lib/logger'
import { canAccessFile, canManageFile } from '../files/files.access.service'
import { checkProjectAccess } from '../../shared/access/project-access'
import {
  getQueueDashboard,
  listRecentFailures,
  retryExtraction,
  cancelExtraction,
  reextractOne,
  makeProjectAiReady,
  backfillFleet,
} from './extractions.service'
import { getExtraction, getExtractionContent } from './extraction-content.service'
import { searchFiles } from './search.service'
import { extractorClient } from './extractor-client'
import { listAudit } from './audit.service'

export const fileIntelligenceRouter = Router()

fileIntelligenceRouter.use(authenticate)
fileIntelligenceRouter.use(clientGate({ allow: 'team-only' }))

async function requireFileAccess(
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const attachmentId = req.params.attachmentId as string
  const { allowed } = await canAccessFile(req.user!.userId, attachmentId, req.user!.role)
  if (!allowed) {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: 'attachment not found' } })
    return
  }
  next()
}

async function requireFileManager(
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  if (!(await canManageFile(req.user!.userId, req.params.attachmentId as string, req.user!.role))) {
    res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Only the uploader can do this' } })
    return
  }
  next()
}

function requireOwner(req: AuthRequest, res: Response, next: NextFunction): void {
  if (req.user!.role !== 'OWNER') {
    res.status(403).json({ error: { code: 'FORBIDDEN', message: 'OWNER role required' } })
    return
  }
  next()
}

// Static /extraction/* routes must precede /extraction/:attachmentId.

fileIntelligenceRouter.get(
  '/extraction/dashboard',
  requireOwner,
  async (_req: AuthRequest, res: Response) => {
    const dash = await getQueueDashboard()
    const failures = await listRecentFailures(50)
    const version = await extractorClient.version().catch(() => null)
    res.json({ data: { dashboard: dash, recentFailures: failures, extractorVersion: version } })
  },
)

fileIntelligenceRouter.post(
  '/extraction/backfill',
  requireOwner,
  validate(backfillSchema),
  async (req: AuthRequest, res: Response) => {
    const { accountId, projectId, mimeType, dateFrom, dateTo } = req.body as z.infer<
      typeof backfillSchema
    >
    const result = await backfillFleet({
      actorUserId: req.user!.userId,
      accountId,
      projectId,
      mimeType,
      dateFrom: dateFrom ? new Date(dateFrom) : undefined,
      dateTo: dateTo ? new Date(dateTo) : undefined,
    })
    res.json({ data: result })
  },
)

fileIntelligenceRouter.post(
  '/extraction/project/:projectId/make-ai-ready',
  async (req: AuthRequest, res: Response) => {
    const projectId = req.params.projectId as string
    const allowed = await checkProjectAccess(req.user!.userId, req.user!.role, projectId)
    if (!allowed) {
      res.status(404).json({ error: { code: 'NOT_FOUND', message: 'project not found' } })
      return
    }
    const queued = await makeProjectAiReady(projectId, req.user!.userId)
    res.json({ data: { queued } })
  },
)

fileIntelligenceRouter.get(
  '/extraction/:attachmentId',
  requireFileAccess,
  async (req: AuthRequest, res: Response) => {
    const ext = await getExtraction(req.params.attachmentId as string)
    if (!ext) {
      res.status(404).json({ error: { code: 'NOT_FOUND', message: 'no extraction' } })
      return
    }
    res.json({ data: ext })
  },
)

fileIntelligenceRouter.get(
  '/extraction/:attachmentId/content',
  requireFileAccess,
  async (req: AuthRequest, res: Response) => {
    const content = await getExtractionContent(req.params.attachmentId as string)
    if (!content) {
      res.status(404).json({ error: { code: 'NOT_FOUND', message: 'attachment not found' } })
      return
    }
    res.json({ data: content })
  },
)

fileIntelligenceRouter.get(
  '/extraction/:attachmentId/audit',
  requireFileAccess,
  async (req: AuthRequest, res: Response) => {
    const audits = await listAudit(req.params.attachmentId as string)
    res.json({ data: audits })
  },
)

fileIntelligenceRouter.post(
  '/extraction/:attachmentId/retry',
  requireFileAccess,
  requireFileManager,
  async (req: AuthRequest, res: Response) => {
    await retryExtraction(req.params.attachmentId as string, req.user!.userId)
    res.json({ data: { ok: true } })
  },
)

fileIntelligenceRouter.post(
  '/extraction/:attachmentId/cancel',
  requireFileAccess,
  requireFileManager,
  async (req: AuthRequest, res: Response) => {
    try {
      await cancelExtraction(req.params.attachmentId as string, req.user!.userId)
      res.json({ data: { ok: true } })
    } catch (err) {
      logger.warn({ err }, 'cancel failed')
      res.status(400).json({ error: { code: 'CANCEL_FAILED', message: (err as Error).message } })
    }
  },
)

fileIntelligenceRouter.post(
  '/extraction/:attachmentId/reextract',
  requireFileAccess,
  requireFileManager,
  async (req: AuthRequest, res: Response) => {
    await reextractOne(req.params.attachmentId as string, req.user!.userId)
    res.json({ data: { ok: true } })
  },
)

fileIntelligenceRouter.post(
  '/search',
  validate(searchFilesSchema),
  async (req: AuthRequest, res: Response) => {
    const body = req.body as z.infer<typeof searchFilesSchema>
    const result = await searchFiles({
      ...body,
      userId: req.user!.userId,
      role: req.user!.role,
      dateFrom: body.dateFrom ? new Date(body.dateFrom) : undefined,
      dateTo: body.dateTo ? new Date(body.dateTo) : undefined,
    })
    res.json({ data: result })
  },
)
