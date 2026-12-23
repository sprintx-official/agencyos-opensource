import { Router, Response } from 'express'
import { BD_ROLES } from '@agencyos/types'
import { authenticate, AuthRequest } from '../../shared/middleware/auth'
import { clientGate } from '../../shared/middleware/client-gate'
import { requireRole } from '../../shared/middleware/roles'
import { logger } from '../../shared/lib/logger'
import { withSignedAvatars } from '../../shared/middleware/sign-avatars'
import { parseDeliverableFilters } from './deliverables-list.filters'
import { listAllDeliverables } from './deliverables-list.service'
import { stripListFinancials, ROLES_WITH_FINANCIALS } from './deliverable-financials'

export const deliverablesListRouter = Router()

deliverablesListRouter.use(authenticate)
deliverablesListRouter.use(clientGate({ allow: 'team-only' }))
deliverablesListRouter.use(requireRole('OWNER', ...BD_ROLES, 'BUILDER'))

const ALLOWED_SORTS = [
  'name',
  'status',
  'internalDeadline',
  'realDeadline',
  'startDate',
  'endDate',
  'budget',
  'orderAcceptedOn',
  'actualDeliveredOn',
  'createdAt',
  'project',
  'assignee',
]

deliverablesListRouter.get('/', async (req: AuthRequest, res: Response) => {
  try {
    const conditions = parseDeliverableFilters(req.query.f)
    const page = parseInt(req.query.page as string) || 1
    const limit = Math.min(parseInt(req.query.limit as string) || 50, 100)
    const sort = ALLOWED_SORTS.includes(req.query.sort as string)
      ? (req.query.sort as string)
      : 'createdAt'
    const order = (req.query.order as string) === 'asc' ? 'asc' : 'desc'

    const { data, total } = await listAllDeliverables({
      userId: req.user!.userId,
      role: req.user!.role,
      search: req.query.search as string | undefined,
      conditions,
      page,
      limit,
      sort,
      order,
    })

    const includeFinancials = ROLES_WITH_FINANCIALS.has(req.user!.role)

    res.json({
      data: await withSignedAvatars(stripListFinancials(data, includeFinancials)),
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    })
  } catch (err) {
    logger.error(err)
    res
      .status(500)
      .json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to fetch deliverables' } })
  }
})
