import { Router } from 'express'
import { logger } from '../../shared/lib/logger'
import { validate } from '../../shared/middleware/validate'
import { publicContentLimit, publicPasswordSchema } from '../files/files.public.router'
import * as docsService from './docs.service'

export const publicDocsRouter = Router()

publicDocsRouter.post(
  '/:slug',
  publicContentLimit,
  validate(publicPasswordSchema),
  async (req, res) => {
    try {
      const result = await docsService.getPublicDoc(String(req.params.slug), req.body.password)
      if ('error' in result) {
        const status = result.error === 'NOT_FOUND' ? 404 : 401
        res.status(status).json({ error: { code: result.error, message: result.error } })
        return
      }
      res.json({ data: result.data })
    } catch (err) {
      logger.error({ err }, 'public doc lookup failed')
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to get doc' } })
    }
  },
)
