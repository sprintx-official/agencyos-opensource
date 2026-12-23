import { Router, Response } from 'express'
import { BD_ROLES } from '@agencyos/types'
import { authenticate, AuthRequest } from '../../shared/middleware/auth'
import { clientGate } from '../../shared/middleware/client-gate'
import { requireRole } from '../../shared/middleware/roles'
import { validate } from '../../shared/middleware/validate'
import {
  createDeliverableSchema,
  updateDeliverableSchema,
  createDeliveryLogSchema,
} from '@agencyos/validation'
import { logger } from '../../shared/lib/logger'
import { logActivity } from '../../shared/lib/activity'
import { withSignedAvatars } from '../../shared/middleware/sign-avatars'
import { isProjectMember } from '../projects/projects.member-management'
import * as service from './deliverables.service'
import {
  ROLES_WITH_FINANCIALS,
  stripDeliverableFinancials,
  stripListFinancials,
} from './deliverable-financials'
import { requireProjectAccess } from './deliverables.guards'
import { timeEntriesRouter } from './deliverable-time-entries.router'

const BRIEF_ROLES_WITH_FULL_PROJECT_ACCESS = new Set<string>(['OWNER', ...BD_ROLES, 'BUILDER'])

function handleDeliverableError(err: unknown, res: Response, fallback: string) {
  logger.error(err)
  res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: fallback } })
}

export const deliverableRouter = Router({ mergeParams: true })
deliverableRouter.param('projectId', requireProjectAccess)
deliverableRouter.use(authenticate)
deliverableRouter.use(clientGate({ allow: 'team-only' }))

// Defined before the requireRole gate below so any project member (not just OWNER/BD/BUILDER) can
// read it, but roles without a scoped project query (HR, TEAM_LEAD) must prove actual membership.
deliverableRouter.get('/:projectId/deliverables/brief', async (req: AuthRequest, res: Response) => {
  try {
    const projectId = req.params.projectId as string
    if (!BRIEF_ROLES_WITH_FULL_PROJECT_ACCESS.has(req.user!.role)) {
      const member = await isProjectMember(projectId, req.user!.userId)
      if (!member) {
        res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Project not found' } })
        return
      }
    }
    const usesPagination = ['page', 'limit', 'sortBy', 'sortOrder'].some(
      (key) => req.query[key] !== undefined,
    )
    if (usesPagination) {
      const page = Math.max(parseInt(String(req.query.page ?? '')) || 1, 1)
      const limit = Math.min(Math.max(parseInt(String(req.query.limit ?? '')) || 20, 1), 100)
      const sortBy = req.query.sortBy === 'updatedAt' ? 'updatedAt' : undefined
      const sortOrder = req.query.sortOrder === 'asc' ? 'asc' : 'desc'
      const result = await service.listDeliverablesPage(projectId, {
        page,
        limit,
        sortBy,
        sortOrder,
      })
      res.json({
        data: await withSignedAvatars(stripListFinancials(result.deliverables, false)),
        pagination: result.pagination,
      })
      return
    }
    const deliverables = await service.listDeliverables(projectId)
    res.json({ data: await withSignedAvatars(stripListFinancials(deliverables, false)) })
  } catch (err) {
    logger.error(err)
    res
      .status(500)
      .json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to fetch deliverables' } })
  }
})
deliverableRouter.use(requireRole('OWNER', ...BD_ROLES, 'BUILDER'))

deliverableRouter.get('/:projectId/deliverables', async (req: AuthRequest, res: Response) => {
  try {
    const deliverables = await service.listDeliverables(req.params.projectId as string)
    res.json({
      data: await withSignedAvatars(
        stripListFinancials(deliverables, ROLES_WITH_FINANCIALS.has(req.user!.role)),
      ),
    })
  } catch (err) {
    logger.error(err)
    res
      .status(500)
      .json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to fetch deliverables' } })
  }
})

deliverableRouter.post(
  '/:projectId/deliverables',
  requireRole('OWNER', ...BD_ROLES),
  validate(createDeliverableSchema),
  async (req: AuthRequest, res: Response) => {
    try {
      const projectId = req.params.projectId as string
      const deliverable = await service.createDeliverable(projectId, req.body)
      logActivity({
        userId: req.user!.userId,
        action: 'CREATED',
        entityType: 'DELIVERABLE',
        entityId: deliverable.id,
        description: `Created deliverable "${deliverable.name}"`,
      })
      res.status(201).json({ data: await withSignedAvatars(deliverable) })
    } catch (err) {
      handleDeliverableError(err, res, 'Failed to create deliverable')
    }
  },
)

deliverableRouter.get(
  '/:projectId/deliverables/:deliverableId',
  async (req: AuthRequest, res: Response) => {
    try {
      const deliverable = await service.getDeliverableById(
        req.params.deliverableId as string,
        req.params.projectId as string,
      )
      if (!deliverable) {
        res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Deliverable not found' } })
        return
      }
      res.json({
        data: await withSignedAvatars(
          stripDeliverableFinancials(deliverable, ROLES_WITH_FINANCIALS.has(req.user!.role)),
        ),
      })
    } catch (err) {
      logger.error(err)
      res
        .status(500)
        .json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to fetch deliverable' } })
    }
  },
)

deliverableRouter.put(
  '/:projectId/deliverables/:deliverableId',
  requireRole('OWNER', ...BD_ROLES),
  validate(updateDeliverableSchema),
  async (req: AuthRequest, res: Response) => {
    try {
      const { projectId, deliverableId } = req.params as Record<string, string>
      const existing = await service.findDeliverable(deliverableId, projectId)
      if (!existing) {
        res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Deliverable not found' } })
        return
      }
      const deliverable = await service.updateDeliverable(
        deliverableId,
        req.body,
        existing.status,
        req.user!,
      )
      logActivity({
        userId: req.user!.userId,
        action: 'UPDATED',
        entityType: 'DELIVERABLE',
        entityId: deliverableId,
        description: `Updated deliverable "${deliverable.name}"`,
      })
      res.json({ data: await withSignedAvatars(deliverable) })
    } catch (err) {
      handleDeliverableError(err, res, 'Failed to update deliverable')
    }
  },
)

deliverableRouter.delete(
  '/:projectId/deliverables/:deliverableId',
  requireRole('OWNER', ...BD_ROLES),
  async (req: AuthRequest, res: Response) => {
    try {
      const { projectId, deliverableId } = req.params as Record<string, string>
      const existing = await service.findDeliverable(deliverableId, projectId)
      if (!existing) {
        res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Deliverable not found' } })
        return
      }
      await service.deleteDeliverable(deliverableId)
      logActivity({
        userId: req.user!.userId,
        action: 'DELETED',
        entityType: 'DELIVERABLE',
        entityId: deliverableId,
        description: `Deleted deliverable "${existing.name}"`,
      })
      res.json({ message: 'Deliverable deleted' })
    } catch (err) {
      logger.error(err)
      res
        .status(500)
        .json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to delete deliverable' } })
    }
  },
)

deliverableRouter.get(
  '/:projectId/deliverables/:deliverableId/deliveries',
  async (req: AuthRequest, res: Response) => {
    try {
      const { projectId, deliverableId } = req.params as Record<string, string>
      const existing = await service.findDeliverable(deliverableId, projectId)
      if (!existing) {
        res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Deliverable not found' } })
        return
      }
      const logs = await service.listDeliveryLogs(deliverableId)
      res.json({ data: await withSignedAvatars(logs) })
    } catch (err) {
      logger.error(err)
      res
        .status(500)
        .json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to fetch delivery logs' } })
    }
  },
)

deliverableRouter.post(
  '/:projectId/deliverables/:deliverableId/deliveries',
  requireRole('OWNER', ...BD_ROLES),
  validate(createDeliveryLogSchema),
  async (req: AuthRequest, res: Response) => {
    try {
      const { projectId, deliverableId } = req.params as Record<string, string>
      const existing = await service.findDeliverable(deliverableId, projectId)
      if (!existing) {
        res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Deliverable not found' } })
        return
      }
      const log = await service.logDelivery(
        deliverableId,
        req.user!.userId,
        req.body.notes,
        req.body.deliveredAt,
      )
      logActivity({
        userId: req.user!.userId,
        action: 'UPDATED',
        entityType: 'DELIVERABLE',
        entityId: deliverableId,
        description: `Logged delivery for "${existing.name}"`,
      })
      res.status(201).json({ data: await withSignedAvatars(log) })
    } catch (err) {
      logger.error(err)
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to log delivery' } })
    }
  },
)

deliverableRouter.use(timeEntriesRouter)

deliverableRouter.get('/:projectId/aggregates', async (req: AuthRequest, res: Response) => {
  try {
    const aggregates = await service.getProjectAggregates(req.params.projectId as string)
    if (!ROLES_WITH_FINANCIALS.has(req.user!.role)) {
      const { platformBreakdown: _platformBreakdown, ...data } = aggregates
      res.json({ data })
      return
    }
    res.json({ data: aggregates })
  } catch (err) {
    logger.error(err)
    res
      .status(500)
      .json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to fetch aggregates' } })
  }
})
