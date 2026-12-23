import { Router } from 'express'
import { z } from 'zod'
import { GetObjectCommand } from '@aws-sdk/client-s3'
import { getSignedUrl } from '@aws-sdk/s3-request-presigner'
import { s3, R2_BUCKET } from '../../shared/lib/storage'
import { logger } from '../../shared/lib/logger'
import { contentDispositionHeader } from '../../shared/lib/content-disposition'
import { validate } from '../../shared/middleware/validate'
import { rateLimit } from '../../shared/lib/rate-limit'
import * as filesSharingService from './files.sharing.service'

const DOWNLOAD_URL_TTL_SECONDS = 3600

export const publicPasswordSchema = z.object({ password: z.string().max(200).optional() })

export const publicContentLimit = rateLimit({
  max: 30,
  windowMs: 15 * 60 * 1000,
  key: (req) => `${req.ip ?? 'unknown'}:${req.params.slug ?? ''}`,
})

export const publicFilesRouter = Router()

publicFilesRouter.post(
  '/:slug',
  publicContentLimit,
  validate(publicPasswordSchema),
  async (req, res) => {
    try {
      const result = await filesSharingService.getPublicFile(
        String(req.params.slug),
        req.body.password,
      )
      if ('error' in result) {
        const status = result.error === 'NOT_FOUND' ? 404 : 401
        res.status(status).json({ error: { code: result.error, message: result.error } })
        return
      }
      const { storageKey: _ignored, ...meta } = result.data
      res.json({ data: meta })
    } catch (err) {
      logger.error({ err }, 'public file lookup failed')
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to get file' } })
    }
  },
)

publicFilesRouter.post(
  '/:slug/download',
  publicContentLimit,
  validate(publicPasswordSchema),
  async (req, res) => {
    try {
      const result = await filesSharingService.getPublicFile(
        String(req.params.slug),
        req.body.password,
      )
      if ('error' in result) {
        const status = result.error === 'NOT_FOUND' ? 404 : 401
        res.status(status).json({ error: { code: result.error, message: result.error } })
        return
      }
      const command = new GetObjectCommand({
        Bucket: R2_BUCKET,
        Key: result.data.storageKey,
        ResponseContentDisposition: contentDispositionHeader('attachment', result.data.fileName),
      })
      const downloadUrl = await getSignedUrl(s3, command, { expiresIn: DOWNLOAD_URL_TTL_SECONDS })
      res.json({
        data: {
          downloadUrl,
          expiresAt: new Date(Date.now() + DOWNLOAD_URL_TTL_SECONDS * 1000).toISOString(),
        },
      })
    } catch (err) {
      logger.error({ err }, 'public file download failed')
      res
        .status(500)
        .json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to generate download URL' } })
    }
  },
)
