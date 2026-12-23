import { Router, Response } from 'express'
import { z } from 'zod'
import { authenticate, AuthRequest } from '../../shared/middleware/auth'
import { clientGate } from '../../shared/middleware/client-gate'
import { validate } from '../../shared/middleware/validate'
import { upsertViewPreferenceSchema, viewKeySchema } from '@agencyos/validation'
import { getPreference, upsertPreference } from './user-view-preferences.service'

const viewKeyParamsSchema = z.object({ viewKey: viewKeySchema })

export const userViewPreferencesRouter = Router()
userViewPreferencesRouter.use(authenticate)
userViewPreferencesRouter.use(clientGate({ allow: 'team-only' }))

userViewPreferencesRouter.get(
  '/:viewKey',
  validate(viewKeyParamsSchema, 'params'),
  async (req: AuthRequest, res: Response) => {
    res.json({ data: await getPreference(req.user!.userId, req.params.viewKey as never) })
  },
)

userViewPreferencesRouter.put(
  '/:viewKey',
  validate(viewKeyParamsSchema, 'params'),
  validate(upsertViewPreferenceSchema),
  async (req: AuthRequest, res: Response) => {
    const config = await upsertPreference(
      req.user!.userId,
      req.params.viewKey as never,
      req.body.config,
    )
    res.json({ data: config })
  },
)
