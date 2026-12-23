import { Router, Response, NextFunction } from 'express'
import { isBdEquivalent } from '@agencyos/types'
import { authenticate, AuthRequest } from '../../shared/middleware/auth'
import { clientGate } from '../../shared/middleware/client-gate'
import { validate } from '../../shared/middleware/validate'
import {
  createOpportunitySchema,
  updateOpportunitySchema,
  changeOpportunityStatusSchema,
  linkOpportunityContactSchema,
} from '@agencyos/validation'
import { logger } from '../../shared/lib/logger'
import { withSignedAvatars } from '../../shared/middleware/sign-avatars'
import { logActivity } from '../../shared/lib/activity'
import * as opportunitiesService from './opportunities.service'
import { buildStatusActivity, buildSalesChannelActivity } from './status-activity'
import { opportunityAttachmentsRouter } from './opportunity-attachments.router'
import { opportunityCommentsRouter } from './opportunity-comments.router'
import { opportunityTimelineRouter } from './opportunity-timeline.router'

export const opportunityRouter = Router()

opportunityRouter.use(authenticate)
opportunityRouter.use(clientGate({ allow: 'team-only' }))

const UUID_PATH = /^\/[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/
const BUILDER_COLLABORATION_PATH = /^\/[0-9a-fA-F-]{36}\/(comments|timeline|attachments)(?:\/.*)?$/
opportunityRouter.use((req: AuthRequest, res: Response, next: NextFunction): void => {
  if (!req.user) {
    res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Not authenticated' } })
    return
  }
  if (req.user.role === 'OWNER' || isBdEquivalent(req.user.role)) {
    next()
    return
  }
  if (req.user.role === 'BUILDER' && req.method === 'GET' && UUID_PATH.test(req.path)) {
    next()
    return
  }
  if (req.user.role === 'BUILDER' && BUILDER_COLLABORATION_PATH.test(req.path)) {
    next()
    return
  }
  res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Insufficient permissions' } })
})

opportunityRouter.get('/', async (req: AuthRequest, res: Response) => {
  try {
    const user = req.user!
    const page = parseInt(req.query.page as string) || 1
    const limit = Math.min(parseInt(req.query.limit as string) || 20, 200)
    const minBudget = req.query.minBudget ? Number(req.query.minBudget) : undefined
    const maxBudget = req.query.maxBudget ? Number(req.query.maxBudget) : undefined

    const parseCsv = (raw: unknown): string[] | undefined => {
      if (typeof raw !== 'string' || raw.length === 0) return undefined
      const parts = raw
        .split(',')
        .map((s) => s.trim())
        .filter((s) => s.length > 0)
      return parts.length > 0 ? parts : undefined
    }

    const result = await opportunitiesService.listOpportunities({
      userId: user.userId,
      role: user.role,
      page,
      limit,
      status: parseCsv(req.query.status),
      type: parseCsv(req.query.type),
      platform: parseCsv(req.query.platform),
      accountContactId: req.query.accountContactId as string | undefined,
      search: req.query.search as string | undefined,
      subcategory: parseCsv(req.query.subcategory),
      assignee: parseCsv(req.query.assignee),
      minBudget: Number.isFinite(minBudget) ? minBudget : undefined,
      maxBudget: Number.isFinite(maxBudget) ? maxBudget : undefined,
      from: req.query.from as string | undefined,
      to: req.query.to as string | undefined,
      sort: req.query.sort as string | undefined,
      order: req.query.order as string | undefined,
    })

    res.json(await withSignedAvatars(result))
  } catch (err: unknown) {
    if (err instanceof Error && err.message === 'FORBIDDEN') {
      res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Access denied' } })
      return
    }
    logger.error({ err }, 'Failed to list opportunities')
    res
      .status(500)
      .json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to list opportunities' } })
  }
})

opportunityRouter.get('/subcategories', async (_req: AuthRequest, res: Response) => {
  try {
    const groups = await opportunitiesService.getSubcategoryGroups()
    res.json({ data: groups })
  } catch (err) {
    logger.error({ err }, 'Failed to list opportunity subcategories')
    res
      .status(500)
      .json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to list subcategories' } })
  }
})

async function guardOpportunityAccess(
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const opportunity = await opportunitiesService.getOpportunity(
    req.params.id as string,
    req.user!.userId,
    req.user!.role,
  )
  if (!opportunity) {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Opportunity not found' } })
    return
  }
  next()
}

opportunityRouter.use('/:id/attachments', guardOpportunityAccess, opportunityAttachmentsRouter)
opportunityRouter.use('/:id/comments', guardOpportunityAccess, opportunityCommentsRouter)
opportunityRouter.use('/:id/timeline', guardOpportunityAccess, opportunityTimelineRouter)

opportunityRouter.get('/:id', async (req: AuthRequest, res: Response) => {
  try {
    const user = req.user!
    const opportunity = await opportunitiesService.getOpportunity(
      req.params.id as string,
      user.userId,
      user.role,
    )

    if (!opportunity) {
      res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Opportunity not found' } })
      return
    }

    res.json(await withSignedAvatars({ data: opportunity }))
  } catch (err) {
    logger.error({ err }, 'Failed to get opportunity')
    res
      .status(500)
      .json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to get opportunity' } })
  }
})

opportunityRouter.post(
  '/',
  validate(createOpportunitySchema),
  async (req: AuthRequest, res: Response) => {
    try {
      const opportunity = await opportunitiesService.createOpportunity(req.body)

      logActivity({
        userId: req.user!.userId,
        action: 'CREATED',
        entityType: 'OPPORTUNITY',
        entityId: opportunity.id,
        description: `Created opportunity "${opportunity.title}"`,
      })

      res.status(201).json(await withSignedAvatars({ data: opportunity }))
    } catch (err: unknown) {
      if (err instanceof Error && err.message === 'SALES_CHANNEL_NOT_FOUND') {
        res.status(400).json({
          error: { code: 'SALES_CHANNEL_NOT_FOUND', message: 'Sales channel not found' },
        })
        return
      }
      logger.error({ err }, 'Failed to create opportunity')
      res
        .status(500)
        .json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to create opportunity' } })
    }
  },
)

opportunityRouter.put(
  '/:id',
  validate(updateOpportunitySchema),
  async (req: AuthRequest, res: Response) => {
    try {
      const result = await opportunitiesService.updateOpportunity(req.params.id as string, req.body)

      if (!result) {
        res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Opportunity not found' } })
        return
      }

      const { opportunity, coercedStatus, salesChannelChange } = result

      if (coercedStatus) {
        logActivity({
          userId: req.user!.userId,
          action: 'UPDATED',
          entityType: 'OPPORTUNITY',
          entityId: opportunity.id,
          description: `Reset status of "${opportunity.title}" to ${coercedStatus.to} after type change (was ${coercedStatus.from})`,
          metadata: {
            previousStatus: coercedStatus.from,
            newStatus: coercedStatus.to,
            reason: 'TYPE_CHANGED',
          },
        })
      }

      if (salesChannelChange) {
        const activity = buildSalesChannelActivity({
          title: opportunity.title,
          ...salesChannelChange,
        })
        if (activity) {
          logActivity({
            userId: req.user!.userId,
            action: 'UPDATED',
            entityType: 'OPPORTUNITY',
            entityId: opportunity.id,
            description: activity.description,
            metadata: activity.metadata,
          })
        }
      }

      res.json(await withSignedAvatars({ data: opportunity }))
    } catch (err: unknown) {
      if (err instanceof Error && err.message === 'SALES_CHANNEL_NOT_FOUND') {
        res.status(400).json({
          error: { code: 'SALES_CHANNEL_NOT_FOUND', message: 'Sales channel not found' },
        })
        return
      }
      logger.error({ err }, 'Failed to update opportunity')
      res
        .status(500)
        .json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to update opportunity' } })
    }
  },
)

opportunityRouter.patch(
  '/:id/status',
  validate(changeOpportunityStatusSchema),
  async (req: AuthRequest, res: Response) => {
    try {
      const result = await opportunitiesService.changeOpportunityStatus(
        req.params.id as string,
        req.body.status,
        { lostReason: req.body.lostReason, lostNote: req.body.lostNote },
        req.user!.userId,
      )

      if (!result) {
        res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Opportunity not found' } })
        return
      }

      const { opportunity, previousStatus, previousLostReason, previousLostNote } = result
      const activity = buildStatusActivity({
        title: opportunity.title,
        newStatus: req.body.status,
        previousStatus,
        lostReason: req.body.lostReason,
        lostNote: req.body.lostNote,
        previousLostReason,
        previousLostNote,
      })

      if (activity) {
        logActivity({
          userId: req.user!.userId,
          action: 'UPDATED',
          entityType: 'OPPORTUNITY',
          entityId: opportunity.id,
          description: activity.description,
          metadata: activity.metadata,
        })
      }

      res.json(await withSignedAvatars({ data: opportunity }))
    } catch (err: unknown) {
      if (err instanceof Error && err.message === 'STATUS_NOT_ALLOWED_FOR_TYPE') {
        res.status(400).json({
          error: {
            code: 'STATUS_NOT_ALLOWED_FOR_TYPE',
            message: 'Status is not allowed for this opportunity type',
          },
        })
        return
      }
      logger.error({ err }, 'Failed to change opportunity status')
      res
        .status(500)
        .json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to change opportunity status' } })
    }
  },
)

opportunityRouter.patch(
  '/:id/contact',
  validate(linkOpportunityContactSchema),
  async (req: AuthRequest, res: Response) => {
    try {
      const opportunity = await opportunitiesService.linkOpportunityContact(
        req.params.id as string,
        req.body.accountContactId,
      )
      if (!opportunity) {
        res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Opportunity not found' } })
        return
      }
      logActivity({
        userId: req.user!.userId,
        action: 'UPDATED',
        entityType: 'OPPORTUNITY',
        entityId: opportunity.id,
        description: req.body.accountContactId
          ? 'Linked opportunity to contact'
          : 'Unlinked opportunity from contact',
      })
      res.json(await withSignedAvatars({ data: opportunity }))
    } catch (err) {
      if (err instanceof Error && err.message === 'CONTACT_NOT_FOUND') {
        res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Contact not found' } })
        return
      }
      logger.error({ err }, 'Failed to link opportunity contact')
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to link contact' } })
    }
  },
)

opportunityRouter.delete('/:id', async (req: AuthRequest, res: Response) => {
  try {
    const result = await opportunitiesService.deleteOpportunity(req.params.id as string)

    if (!result) {
      res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Opportunity not found' } })
      return
    }

    logActivity({
      userId: req.user!.userId,
      action: 'DELETED',
      entityType: 'OPPORTUNITY',
      entityId: req.params.id as string,
      description: `Deleted opportunity ${req.params.id}`,
    })

    res.json({ data: { success: true } })
  } catch (err) {
    logger.error({ err }, 'Failed to delete opportunity')
    res
      .status(500)
      .json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to delete opportunity' } })
  }
})
