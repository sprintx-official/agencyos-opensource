import { Router, Response } from 'express'
import { BD_ROLES } from '@agencyos/types'
import { authenticate, AuthRequest } from '../../shared/middleware/auth'
import { clientGate } from '../../shared/middleware/client-gate'
import { requireRole } from '../../shared/middleware/roles'
import { validate } from '../../shared/middleware/validate'
import {
  createAccountSchema,
  updateAccountSchema,
  quickCreateAccountSchema,
  createTouchSchema,
  updateNextStepSchema,
  createTagSchema,
} from '@agencyos/validation'
import { logger } from '../../shared/lib/logger'
import { accountIdsWithUnread } from './account-unread.service'
import { logActivity } from '../../shared/lib/activity'
import { withSignedAvatars } from '../../shared/middleware/sign-avatars'
import * as accountsService from './accounts.service'
import { contactsRouter } from './contacts.router'
import { assignmentsRouter } from './assignments.router'
import { bulkRouter } from './bulk.router'
import { parseAccountFilters } from './accounts.filters'
import { requireAccount } from './accounts.router-helpers'

export const accountRouter = Router()

accountRouter.use(authenticate)
accountRouter.use(clientGate({ allow: 'team-only' }))

// Above the OWNER/BD role gate: tags are shared with tasks, which builders use
accountRouter.get('/meta/tags', async (_req: AuthRequest, res: Response) => {
  try {
    const tags = await accountsService.listTags()
    res.json({ data: tags })
  } catch (err) {
    logger.error(err)
    res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to fetch tags' } })
  }
})

accountRouter.get('/meta/countries', async (_req: AuthRequest, res: Response) => {
  try {
    const countries = await accountsService.listCountries()
    res.json({ data: countries })
  } catch (err) {
    logger.error(err)
    res
      .status(500)
      .json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to fetch countries' } })
  }
})

accountRouter.post(
  '/meta/tags',
  validate(createTagSchema),
  async (req: AuthRequest, res: Response) => {
    try {
      const tag = await accountsService.createTag(req.body.name, req.body.color)
      res.status(201).json({ data: tag })
    } catch (err) {
      logger.error(err)
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to create tag' } })
    }
  },
)

accountRouter.get('/options', async (req: AuthRequest, res: Response) => {
  try {
    const options = await accountsService.listAccountOptions({
      userId: req.user!.userId,
      role: req.user!.role,
    })
    res.json({ data: options })
  } catch (err) {
    logger.error(err)
    res
      .status(500)
      .json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to fetch account options' } })
  }
})

accountRouter.use(requireRole('OWNER', ...BD_ROLES))

accountRouter.get('/', async (req: AuthRequest, res: Response) => {
  try {
    // Kanban `status=PROSPECT,INQUIRY,...` forces non-terminal statuses over user filters.
    const statusQ = req.query.status
    const pipelineStatus = Array.isArray(statusQ)
      ? (statusQ as string[])
      : typeof statusQ === 'string' && statusQ.length > 0
        ? statusQ.split(',')
        : undefined

    const conditions = parseAccountFilters(req.query.f)

    const filterParams = {
      userId: req.user!.userId,
      role: req.user!.role,
      pipelineStatus,
      search: req.query.search as string | undefined,
      conditions,
    }

    if (req.query.stats === '1' || req.query.stats === 'only') {
      const stats = await accountsService.getAccountsStats(filterParams)
      res.json({ stats })
      return
    }

    const page = parseInt(req.query.page as string) || 1
    const limit = Math.min(parseInt(req.query.limit as string) || 50, 100)
    const ALLOWED_SORTS = [
      'name',
      'lastContactDate',
      'nextStepDueAt',
      'estimatedValue',
      'status',
      'createdAt',
      'lastActivityAt',
    ]
    const sort = ALLOWED_SORTS.includes(req.query.sort as string)
      ? (req.query.sort as string)
      : 'createdAt'
    const order = (req.query.order as string) === 'asc' ? 'asc' : 'desc'

    const { data, total } = await accountsService.listAccounts({
      ...filterParams,
      page,
      limit,
      sort,
      order,
    })
    const signed = await withSignedAvatars(data)

    if (req.query.withUnread !== '1') {
      res.json({
        data: signed,
        pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
      })
      return
    }

    const unreadAccountIds = await accountIdsWithUnread(
      data.map((account: { id: string }) => account.id),
      req.user!.userId,
    )

    res.json({
      data: signed.map((account: { id: string }) => ({
        ...account,
        hasUnread: unreadAccountIds.has(account.id),
      })),
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    })
  } catch (err) {
    logger.error(err)
    res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to fetch accounts' } })
  }
})

accountRouter.post(
  '/quick-create',
  validate(quickCreateAccountSchema),
  async (req: AuthRequest, res: Response) => {
    try {
      const result = await accountsService.quickCreateAccount({
        ...req.body,
        createdById: req.user!.userId,
      })
      res.status(201).json({ data: result })
    } catch (err) {
      logger.error(err)
      res.status(500).json({ error: { code: 'SERVER_ERROR', message: 'Failed to create account' } })
    }
  },
)

accountRouter.use('/bulk', bulkRouter)

accountRouter.get('/:id', async (req: AuthRequest, res: Response) => {
  try {
    const account = await accountsService.getAccountById(
      req.params.id as string,
      req.user!.userId,
      req.user!.role,
    )
    if (!account) {
      res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Account not found' } })
      return
    }
    res.json({ data: await withSignedAvatars(accountsService.formatAccountDetail(account)) })
  } catch (err) {
    logger.error(err)
    res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to fetch account' } })
  }
})

accountRouter.post('/', validate(createAccountSchema), async (req: AuthRequest, res: Response) => {
  try {
    const { tagIds, primaryOwnerId, ...body } = req.body
    const data = await accountsService.createAccount(body, tagIds, primaryOwnerId, req.user!.userId)
    logActivity({
      userId: req.user!.userId,
      action: 'CREATED',
      entityType: 'CLIENT',
      entityId: data.id,
      description: `Created account "${data.name}"`,
    })
    res.status(201).json({ data })
  } catch (err) {
    logger.error(err)
    res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to create account' } })
  }
})

accountRouter.put(
  '/:id',
  validate(updateAccountSchema),
  async (req: AuthRequest, res: Response) => {
    try {
      const id = req.params.id as string
      if (!(await requireAccount(req, res, id))) return
      if (req.body.excludedFromStats !== undefined && req.user!.role !== 'OWNER') {
        res.status(403).json({
          error: { code: 'FORBIDDEN', message: 'Only owners can change stats exclusion' },
        })
        return
      }
      const { tagIds, primaryOwnerId, ...rawBody } = req.body
      const data = await accountsService.updateAccount(id, rawBody, tagIds, primaryOwnerId)
      logActivity({
        userId: req.user!.userId,
        action: 'UPDATED',
        entityType: 'CLIENT',
        entityId: id,
        description: `Updated account "${data.name}"`,
      })
      res.json({ data })
    } catch (err) {
      logger.error(err)
      res
        .status(500)
        .json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to update account' } })
    }
  },
)

accountRouter.delete('/:id', async (req: AuthRequest, res: Response) => {
  try {
    const id = req.params.id as string
    if (!(await requireAccount(req, res, id))) return
    await accountsService.deleteAccount(id)
    res.json({ message: 'Account deleted' })
  } catch (err) {
    logger.error(err)
    res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to delete account' } })
  }
})

accountRouter.post(
  '/:id/touches',
  validate(createTouchSchema),
  async (req: AuthRequest, res: Response) => {
    try {
      const accountId = req.params.id as string
      if (!(await requireAccount(req, res, accountId))) return
      const result = await accountsService.logTouch({
        accountId,
        userId: req.user!.userId,
        kind: req.body.kind,
        note: req.body.note ?? null,
        at: req.body.at ? new Date(req.body.at) : undefined,
      })
      res.status(201).json({ data: result })
    } catch (err) {
      logger.error(err)
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to log touch' } })
    }
  },
)

accountRouter.patch(
  '/:id/next-step',
  validate(updateNextStepSchema),
  async (req: AuthRequest, res: Response) => {
    try {
      const accountId = req.params.id as string
      if (!(await requireAccount(req, res, accountId))) return
      const account = await accountsService.setNextStep({
        accountId,
        text: req.body.text ?? null,
        dueAt: req.body.dueAt ? new Date(req.body.dueAt) : null,
      })
      res.json({ data: account })
    } catch (err) {
      logger.error(err)
      res
        .status(500)
        .json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to update next step' } })
    }
  },
)

accountRouter.get('/:id/projects', async (req: AuthRequest, res: Response) => {
  try {
    const id = req.params.id as string
    if (!(await requireAccount(req, res, id))) return
    const projects = await accountsService.listAccountProjects(id)
    res.json({ data: await withSignedAvatars(projects) })
  } catch (err) {
    logger.error(err)
    res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to fetch projects' } })
  }
})

accountRouter.get('/:id/opportunities', async (req: AuthRequest, res: Response) => {
  try {
    const id = req.params.id as string
    if (!(await requireAccount(req, res, id))) return
    const opportunities = await accountsService.listAccountOpportunities(id)
    res.json({ data: opportunities })
  } catch (err) {
    logger.error(err)
    res
      .status(500)
      .json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to fetch opportunities' } })
  }
})

accountRouter.get('/:id/activity', async (req: AuthRequest, res: Response) => {
  try {
    const accountId = req.params.id as string
    if (!(await requireAccount(req, res, accountId))) return
    const page = Math.max(1, parseInt(req.query.page as string) || 1)
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit as string) || 10))
    const result = await accountsService.listActivity(accountId, page, limit)
    res.json(await withSignedAvatars(result))
  } catch (err) {
    logger.error(err)
    res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to fetch activity' } })
  }
})

accountRouter.use('/:id/contacts', contactsRouter)
accountRouter.use('/:id/assignments', assignmentsRouter)
