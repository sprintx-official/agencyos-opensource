import { Router, type Request, type Response } from 'express'
import { z } from 'zod'
import { authenticate, type AuthRequest } from '../../shared/middleware/auth'
import { clientGate } from '../../shared/middleware/client-gate'
import { validate } from '../../shared/middleware/validate'
import { badRequest } from '../../shared/lib/http-error'
import { consentDecision, loadAuthRequestForConsent } from './oauth.consent.service'

const detailsQuerySchema = z.object({ ar: z.string().min(1) })
const decisionBodySchema = z.object({ ar: z.string(), approve: z.boolean() })

export const consentRouter = Router()

consentRouter.use(authenticate)
consentRouter.use(clientGate({ allow: 'team-only' }))

consentRouter.get(
  '/details',
  validate(detailsQuerySchema, 'query'),
  async (req: Request, res: Response) => {
    const details = await loadAuthRequestForConsent(req.query.ar as string)
    if (!details) throw badRequest('INVALID_REQUEST', 'Auth request expired or invalid')
    res.json({ data: details })
  },
)

consentRouter.post(
  '/decision',
  validate(decisionBodySchema),
  async (req: AuthRequest, res: Response) => {
    const result = await consentDecision({
      arToken: req.body.ar,
      approve: req.body.approve,
      userId: req.user!.userId,
    })
    res.json({ data: { redirectTo: result.redirectTo } })
  },
)
