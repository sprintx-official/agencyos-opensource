import { Router, type Response } from 'express'
import { updateCallVideoBackgroundPreferenceSchema } from '@agencyos/validation'
import type { AuthRequest } from '../../shared/middleware/auth'
import { validate } from '../../shared/middleware/validate'
import { logger } from '../../shared/lib/logger'
import {
  getCallVideoBackgroundPreference,
  saveCallVideoBackgroundPreference,
} from './calls.preferences.service'

export const callsPreferencesRouter = Router()

callsPreferencesRouter.get('/video-background', async (req: AuthRequest, res: Response) => {
  try {
    const preference = await getCallVideoBackgroundPreference(req.user!.userId)
    res.json({ preference })
  } catch (err) {
    logger.error({ err }, 'failed to load call video background preference')
    res.status(500).json({
      error: { code: 'INTERNAL', message: 'Failed to load video background preference' },
    })
  }
})

callsPreferencesRouter.put(
  '/video-background',
  validate(updateCallVideoBackgroundPreferenceSchema),
  async (req: AuthRequest, res: Response) => {
    try {
      const preference = await saveCallVideoBackgroundPreference(
        req.user!.userId,
        req.body.preference,
      )
      res.json({ preference })
    } catch (err) {
      logger.error({ err }, 'failed to save call video background preference')
      res.status(500).json({
        error: { code: 'INTERNAL', message: 'Failed to save video background preference' },
      })
    }
  },
)
