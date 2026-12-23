import { Router, Response } from 'express'
import { AuthRequest } from '../../shared/middleware/auth'
import { validate } from '../../shared/middleware/validate'
import { createTimeEntrySchema, updateTimeEntrySchema } from '@agencyos/validation'
import { logger } from '../../shared/lib/logger'
import { logActivity } from '../../shared/lib/activity'
import { withSignedAvatars } from '../../shared/middleware/sign-avatars'
import * as service from './deliverables.service'
import { requireProjectAccess } from './deliverables.guards'

export const timeEntriesRouter = Router({ mergeParams: true })
timeEntriesRouter.param('projectId', requireProjectAccess)

timeEntriesRouter.get(
  '/:projectId/deliverables/:deliverableId/time-entries',
  async (req: AuthRequest, res: Response) => {
    try {
      const { projectId, deliverableId } = req.params as Record<string, string>
      const existing = await service.findDeliverable(deliverableId, projectId)
      if (!existing) {
        res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Deliverable not found' } })
        return
      }
      const entries = await service.listTimeEntries(
        deliverableId,
        req.query.weekStart as string | undefined,
      )
      res.json({ data: await withSignedAvatars(entries) })
    } catch (err) {
      logger.error(err)
      res
        .status(500)
        .json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to fetch time entries' } })
    }
  },
)

timeEntriesRouter.post(
  '/:projectId/deliverables/:deliverableId/time-entries',
  validate(createTimeEntrySchema),
  async (req: AuthRequest, res: Response) => {
    try {
      const { projectId, deliverableId } = req.params as Record<string, string>
      const existing = await service.findDeliverable(deliverableId, projectId)
      if (!existing) {
        res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Deliverable not found' } })
        return
      }
      const entry = await service.createTimeEntry(deliverableId, req.user!.userId, req.body)
      logActivity({
        userId: req.user!.userId,
        action: 'CREATED',
        entityType: 'DELIVERABLE',
        entityId: deliverableId,
        description: `Logged ${req.body.hours}h time entry`,
      })
      res.status(201).json({ data: await withSignedAvatars(entry) })
    } catch (err) {
      logger.error(err)
      res
        .status(500)
        .json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to create time entry' } })
    }
  },
)

timeEntriesRouter.put(
  '/:projectId/deliverables/:deliverableId/time-entries/:entryId',
  validate(updateTimeEntrySchema),
  async (req: AuthRequest, res: Response) => {
    try {
      const { projectId, deliverableId, entryId } = req.params as Record<string, string>
      const existing = await service.findDeliverable(deliverableId, projectId)
      if (!existing) {
        res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Deliverable not found' } })
        return
      }
      const entry = await service.findTimeEntry(entryId, deliverableId)
      if (!entry) {
        res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Time entry not found' } })
        return
      }
      if (req.user!.role === 'BUILDER' && entry.userId !== req.user!.userId) {
        res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Can only edit own entries' } })
        return
      }
      const updated = await service.updateTimeEntry(entryId, req.body)
      logActivity({
        userId: req.user!.userId,
        action: 'UPDATED',
        entityType: 'DELIVERABLE',
        entityId: deliverableId,
        description: `Updated time entry`,
      })
      res.json({ data: await withSignedAvatars(updated) })
    } catch (err) {
      logger.error(err)
      res
        .status(500)
        .json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to update time entry' } })
    }
  },
)

timeEntriesRouter.delete(
  '/:projectId/deliverables/:deliverableId/time-entries/:entryId',
  async (req: AuthRequest, res: Response) => {
    try {
      const { projectId, deliverableId, entryId } = req.params as Record<string, string>
      const existing = await service.findDeliverable(deliverableId, projectId)
      if (!existing) {
        res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Deliverable not found' } })
        return
      }
      const entry = await service.findTimeEntry(entryId, deliverableId)
      if (!entry) {
        res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Time entry not found' } })
        return
      }
      if (req.user!.role === 'BUILDER' && entry.userId !== req.user!.userId) {
        res
          .status(403)
          .json({ error: { code: 'FORBIDDEN', message: 'Can only delete own entries' } })
        return
      }
      await service.deleteTimeEntry(entryId)
      logActivity({
        userId: req.user!.userId,
        action: 'DELETED',
        entityType: 'DELIVERABLE',
        entityId: deliverableId,
        description: `Deleted time entry`,
      })
      res.json({ message: 'Time entry deleted' })
    } catch (err) {
      logger.error(err)
      res
        .status(500)
        .json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to delete time entry' } })
    }
  },
)
