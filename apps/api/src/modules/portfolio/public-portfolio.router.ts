import { Router, type NextFunction, type Request, type Response } from 'express'
import { z } from 'zod'
import { publicPortfolioSlugParamSchema } from '@agencyos/validation'
import { validate } from '../../shared/middleware/validate'
import { handlePortfolioError } from './portfolio.router-error'
import {
  getPublicCaseStudy,
  listPublicPortfolio,
  PUBLIC_TERM_FILTERS,
  safeEqual,
  type PublicTermFilters,
} from './portfolio-public.service'

const termQueryFields = Object.fromEntries(
  Object.keys(PUBLIC_TERM_FILTERS).map((key) => [
    key,
    z.string().trim().min(1).max(100).optional(),
  ]),
) as Record<keyof typeof PUBLIC_TERM_FILTERS, z.ZodOptional<z.ZodString>>

const querySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(100),
    includePrivate: z.enum(['true', 'false']).optional(),
    featured: z.enum(['true', 'false']).optional(),
    ...termQueryFields,
  })
  .strict()

const detailQuerySchema = z.object({ token: z.string().trim().min(1).max(128).optional() }).strict()

const PUBLIC_CACHE = 'public, s-maxage=60, stale-while-revalidate=300'
const PRIVATE_CACHE = 'private, no-store'

function configuredKey() {
  return process.env.PORTFOLIO_PUBLIC_API_KEY?.trim() || undefined
}

function requireBuildKey(req: Request, res: Response, next: NextFunction): void {
  res.setHeader('Vary', 'x-portfolio-key')
  const key = configuredKey()
  if (!key) {
    next()
    return
  }
  const provided = req.header('x-portfolio-key')
  if (!provided || !safeEqual(provided, key)) {
    res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Portfolio key required' } })
    return
  }
  res.locals.portfolioKeyVerified = true
  next()
}

export const publicPortfolioRouter = Router()
publicPortfolioRouter.use(requireBuildKey)

publicPortfolioRouter.get('/', validate(querySchema, 'query'), async (req, res) => {
  try {
    const query = req.query as unknown as z.infer<typeof querySchema>
    const includePrivate =
      query.includePrivate === 'true' && res.locals.portfolioKeyVerified === true
    res.setHeader('Cache-Control', includePrivate ? PRIVATE_CACHE : PUBLIC_CACHE)
    const terms = Object.fromEntries(
      Object.keys(PUBLIC_TERM_FILTERS).map((key) => [key, query[key as keyof PublicTermFilters]]),
    )
    res.json(
      await listPublicPortfolio(query.page, query.limit, {
        includePrivate,
        ...(query.featured ? { featured: query.featured === 'true' } : {}),
        ...(Object.values(terms).some(Boolean) ? { terms } : {}),
      }),
    )
  } catch (error) {
    handlePortfolioError(error, res, 'public list')
  }
})

publicPortfolioRouter.get(
  '/:slug',
  validate(publicPortfolioSlugParamSchema, 'params'),
  validate(detailQuerySchema, 'query'),
  async (req, res) => {
    try {
      const { token } = req.query as unknown as z.infer<typeof detailQuerySchema>
      const result = await getPublicCaseStudy(req.params.slug as string, token)
      res.setHeader('Cache-Control', result.visibility === 'PRIVATE' ? PRIVATE_CACHE : PUBLIC_CACHE)
      res.json({ data: result.data })
    } catch (error) {
      handlePortfolioError(error, res, 'public detail')
    }
  },
)
