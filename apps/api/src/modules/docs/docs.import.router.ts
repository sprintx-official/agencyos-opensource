import { Router, Response, Request, NextFunction } from 'express'
import type { z } from 'zod'
import multer from 'multer'
import type { ClientGateRequest } from '../../shared/middleware/client-gate'
import { importDocsBodySchema } from '@agencyos/validation'
import { logger } from '../../shared/lib/logger'
import { validate } from '../../shared/middleware/validate'
import { logActivity } from '../../shared/lib/activity'
import { importDocsFromZip } from './docs.import.service'
import { canAccessDoc } from './docs.access.service'

export const docsImportRouter = Router()

const importUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 100 * 1024 * 1024 },
})

function emptyToNull(v: unknown): string | null | undefined {
  if (v === undefined) return undefined
  if (v === '' || v === null) return null
  return String(v)
}

function normalizeImportBody(req: Request, res: Response, next: NextFunction): void {
  const { tagIds } = req.body
  let parsedTagIds: unknown = undefined
  if (tagIds !== undefined && tagIds !== null && tagIds !== '') {
    if (typeof tagIds === 'string') {
      try {
        parsedTagIds = JSON.parse(tagIds)
      } catch {
        res
          .status(400)
          .json({ error: { code: 'BAD_REQUEST', message: 'tagIds must be valid JSON' } })
        return
      }
    } else {
      parsedTagIds = tagIds
    }
  }
  req.body = {
    parentId: emptyToNull(req.body.parentId),
    projectId: emptyToNull(req.body.projectId),
    accountId: emptyToNull(req.body.accountId),
    deliverableId: emptyToNull(req.body.deliverableId),
    tagIds: parsedTagIds,
  }
  next()
}

docsImportRouter.post(
  '/import',
  importUpload.single('file'),
  normalizeImportBody,
  validate(importDocsBodySchema, 'body'),
  async (req: ClientGateRequest, res: Response) => {
    if (req.user?.role === 'CLIENT') {
      res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Not allowed' } })
      return
    }
    try {
      if (!req.file) {
        res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'No file provided' } })
        return
      }
      const body = req.body as z.infer<typeof importDocsBodySchema>

      if (body.parentId) {
        const { allowed } = await canAccessDoc(
          req.user!.userId,
          body.parentId,
          req.user!.role,
          req.clientProjectIds,
        )
        if (!allowed) {
          res.status(403).json({ error: { code: 'FORBIDDEN', message: 'No access to parent doc' } })
          return
        }
      }
      const result = await importDocsFromZip(req.file.buffer, {
        userId: req.user!.userId,
        ...body,
      })

      logActivity({
        userId: req.user!.userId,
        action: 'IMPORTED',
        entityType: 'DOC',
        entityId: result.createdDocIds[0] ?? 'import',
        description: `Imported ${result.createdDocIds.length} docs from Docmost`,
        metadata: {
          count: result.createdDocIds.length,
          imageCount: result.imageCount,
          warnings: result.warnings.length,
          skipped: result.skipped.length,
        },
      })

      res.status(201).json({ data: result })
    } catch (err) {
      logger.error(err, 'Doc import failed')
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Import failed' } })
    }
  },
)
