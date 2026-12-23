import { Router, Response } from 'express'
import { AuthRequest } from '../../shared/middleware/auth'
import { validate } from '../../shared/middleware/validate'
import { createActionItemSchema, updateActionItemSchema } from '@agencyos/validation'
import { logger } from '../../shared/lib/logger'
import { withSignedAvatars } from '../../shared/middleware/sign-avatars'
import * as meetingsService from './meetings.service'
import * as actionItemsService from './meeting-action-items.service'

export const actionItemsRouter = Router({ mergeParams: true })

actionItemsRouter.post(
  '/',
  validate(createActionItemSchema),
  async (req: AuthRequest, res: Response) => {
    try {
      const meetingId = req.params.id as string
      const meeting = await meetingsService.getMeetingById(
        meetingId,
        req.user!.userId,
        req.user!.role,
      )
      if (!meeting) {
        res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Meeting not found' } })
        return
      }
      const actionItem = await actionItemsService.createActionItem(
        meetingId,
        req.body.title,
        req.body.assignedToId,
      )
      res.status(201).json({ data: await withSignedAvatars(actionItem) })
    } catch (err) {
      logger.error(err)
      res
        .status(500)
        .json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to create action item' } })
    }
  },
)

actionItemsRouter.patch(
  '/:actionItemId',
  validate(updateActionItemSchema),
  async (req: AuthRequest, res: Response) => {
    try {
      const meetingId = req.params.id as string
      const actionItemId = req.params.actionItemId as string
      const meeting = await meetingsService.getMeetingById(
        meetingId,
        req.user!.userId,
        req.user!.role,
      )
      if (!meeting) {
        res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Meeting not found' } })
        return
      }
      const existing = await actionItemsService.findActionItem(actionItemId, meetingId)
      if (!existing) {
        res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Action item not found' } })
        return
      }
      const actionItem = await actionItemsService.updateActionItem(actionItemId, req.body)
      res.json({ data: await withSignedAvatars(actionItem) })
    } catch (err) {
      logger.error(err)
      res
        .status(500)
        .json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to update action item' } })
    }
  },
)

actionItemsRouter.delete('/:actionItemId', async (req: AuthRequest, res: Response) => {
  try {
    const meetingId = req.params.id as string
    const actionItemId = req.params.actionItemId as string
    const meeting = await meetingsService.getMeetingById(
      meetingId,
      req.user!.userId,
      req.user!.role,
    )
    if (!meeting) {
      res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Meeting not found' } })
      return
    }
    const existing = await actionItemsService.findActionItem(actionItemId, meetingId)
    if (!existing) {
      res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Action item not found' } })
      return
    }
    await actionItemsService.deleteActionItem(actionItemId)
    res.json({ message: 'Action item deleted' })
  } catch (err) {
    logger.error(err)
    res
      .status(500)
      .json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to delete action item' } })
  }
})
