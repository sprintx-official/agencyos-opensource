import { Router } from 'express'
import { BD_ROLES } from '@agencyos/types'
import {
  createPortfolioEntrySchema,
  createPortfolioTermSchema,
  listPortfolioEntriesSchema,
  portfolioEntryIdParamSchema,
  reorderPortfolioEntriesSchema,
  updatePortfolioEntrySchema,
} from '@agencyos/validation'
import { authenticate, type AuthRequest } from '../../shared/middleware/auth'
import { requireRole } from '../../shared/middleware/roles'
import { validate } from '../../shared/middleware/validate'
import { portfolioAssetsRouter } from './portfolio-assets.router'
import { handlePortfolioError } from './portfolio.router-error'
import * as service from './portfolio.service'

export const portfolioRouter = Router()
portfolioRouter.use(authenticate)
portfolioRouter.use(requireRole('OWNER', ...BD_ROLES))
portfolioRouter.use(portfolioAssetsRouter)

portfolioRouter.get('/', validate(listPortfolioEntriesSchema, 'query'), async (req, res) => {
  try {
    res.json(await service.listPortfolioEntries(req.query as never))
  } catch (error) {
    handlePortfolioError(error, res, 'list')
  }
})

portfolioRouter.post('/', validate(createPortfolioEntrySchema), async (req: AuthRequest, res) => {
  try {
    res.status(201).json({
      data: await service.createPortfolioEntry(req.user!.userId, req.body),
    })
  } catch (error) {
    handlePortfolioError(error, res, 'create')
  }
})

portfolioRouter.post('/reorder', validate(reorderPortfolioEntriesSchema), async (req, res) => {
  try {
    res.json({ data: await service.reorderPortfolioEntries(req.body.entries) })
  } catch (error) {
    handlePortfolioError(error, res, 'reorder')
  }
})

portfolioRouter.get('/terms', async (_req, res) => {
  try {
    res.json({ data: await service.listPortfolioTerms() })
  } catch (error) {
    handlePortfolioError(error, res, 'list terms')
  }
})

portfolioRouter.post('/terms', validate(createPortfolioTermSchema), async (req, res) => {
  try {
    res.status(201).json({ data: await service.createPortfolioTerm(req.body.kind, req.body.name) })
  } catch (error) {
    handlePortfolioError(error, res, 'create term')
  }
})

portfolioRouter.get('/:id', validate(portfolioEntryIdParamSchema, 'params'), async (req, res) => {
  try {
    res.json({ data: await service.getPortfolioEntry(req.params.id as string) })
  } catch (error) {
    handlePortfolioError(error, res, 'detail')
  }
})

portfolioRouter.patch(
  '/:id',
  validate(portfolioEntryIdParamSchema, 'params'),
  validate(updatePortfolioEntrySchema),
  async (req: AuthRequest, res) => {
    try {
      res.json({
        data: await service.updatePortfolioEntry(
          req.user!.userId,
          req.params.id as string,
          req.body,
        ),
      })
    } catch (error) {
      handlePortfolioError(error, res, 'update')
    }
  },
)

portfolioRouter.post(
  '/:id/publish',
  validate(portfolioEntryIdParamSchema, 'params'),
  async (req: AuthRequest, res) => {
    try {
      res.json({
        data: await service.publishPortfolioEntry(req.user!.userId, req.params.id as string),
      })
    } catch (error) {
      handlePortfolioError(error, res, 'publish')
    }
  },
)

portfolioRouter.post(
  '/:id/case-study/mark-current',
  validate(portfolioEntryIdParamSchema, 'params'),
  async (req, res) => {
    try {
      res.json({ data: await service.markCaseStudyCurrent(req.params.id as string) })
    } catch (error) {
      handlePortfolioError(error, res, 'mark case study current')
    }
  },
)

portfolioRouter.post(
  '/:id/archive',
  validate(portfolioEntryIdParamSchema, 'params'),
  async (req: AuthRequest, res) => {
    try {
      res.json({
        data: await service.archivePortfolioEntry(req.user!.userId, req.params.id as string),
      })
    } catch (error) {
      handlePortfolioError(error, res, 'archive')
    }
  },
)
