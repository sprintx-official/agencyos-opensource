import { Router, Response } from 'express'
import { AuthRequest } from '../../shared/middleware/auth'
import { validate } from '../../shared/middleware/validate'
import {
  bulkStatusSchema,
  bulkAssignSchema,
  bulkTagSchema,
  bulkDeleteSchema,
} from '@agencyos/validation'
import { logger } from '../../shared/lib/logger'
import * as bulkService from './bulk.service'
import { BuilderNotAssignableError } from './assignments.service'

export const bulkRouter = Router()

bulkRouter.patch('/status', validate(bulkStatusSchema), async (req: AuthRequest, res: Response) => {
  try {
    const { ids, status } = req.body
    const ctx = { userId: req.user!.userId, role: req.user!.role }
    const updated = await bulkService.bulkUpdateStatus(ctx, ids, status)
    res.json({ data: { updated } })
  } catch (err) {
    logger.error({ err }, 'Bulk status update failed')
    res.status(500).json({ error: 'Internal server error' })
  }
})

bulkRouter.patch('/assign', validate(bulkAssignSchema), async (req: AuthRequest, res: Response) => {
  try {
    const { ids, userId: assigneeId } = req.body
    const ctx = { userId: req.user!.userId, role: req.user!.role }
    const updated = await bulkService.bulkAssign(ctx, ids, assigneeId)
    res.json({ data: { updated } })
  } catch (err) {
    if (err instanceof BuilderNotAssignableError) {
      res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: err.message } })
      return
    }
    logger.error({ err }, 'Bulk assign failed')
    res.status(500).json({ error: 'Internal server error' })
  }
})

bulkRouter.patch('/tag', validate(bulkTagSchema), async (req: AuthRequest, res: Response) => {
  try {
    const { ids, tagId } = req.body
    const ctx = { userId: req.user!.userId, role: req.user!.role }
    const updated = await bulkService.bulkTag(ctx, ids, tagId)
    res.json({ data: { updated } })
  } catch (err) {
    logger.error({ err }, 'Bulk tag failed')
    res.status(500).json({ error: 'Internal server error' })
  }
})

bulkRouter.delete('/', validate(bulkDeleteSchema), async (req: AuthRequest, res: Response) => {
  try {
    const { ids } = req.body
    const ctx = { userId: req.user!.userId, role: req.user!.role }
    const deleted = await bulkService.bulkDelete(ctx, ids)
    res.json({ data: { deleted } })
  } catch (err) {
    logger.error({ err }, 'Bulk delete failed')
    res.status(500).json({ error: 'Internal server error' })
  }
})
