import { Router, type Response } from 'express'
import {
  importAttachmentUploadAbortSchema,
  importAttachmentUploadCompleteSchema,
  importAttachmentUploadInitSchema,
  importAttachmentUploadPartSchema,
} from '@agencyos/validation'
import { logger } from '../../shared/lib/logger'
import type { AuthRequest } from '../../shared/middleware/auth'
import { clientGate } from '../../shared/middleware/client-gate'
import { validate } from '../../shared/middleware/validate'
import {
  abortImportAttachmentUpload,
  completeImportAttachmentUpload,
  ImportAttachmentUploadError,
  initiateImportAttachmentUpload,
  signImportAttachmentUploadPart,
} from './import-attachment-upload.service'

export const importAttachmentUploadRouter = Router()

importAttachmentUploadRouter.use(clientGate({ allow: 'team-only' }))

importAttachmentUploadRouter.post(
  '/',
  validate(importAttachmentUploadInitSchema),
  async (req: AuthRequest, res: Response) => {
    try {
      const { messageId, ...file } = req.body
      const result = await initiateImportAttachmentUpload(messageId, file, actor(req))
      res.status(201).json({ data: result })
    } catch (err) {
      handleUploadError(err, res, 'Failed to start attachment upload')
    }
  },
)

importAttachmentUploadRouter.post(
  '/part-url',
  validate(importAttachmentUploadPartSchema),
  async (req: AuthRequest, res: Response) => {
    try {
      const result = await signImportAttachmentUploadPart(req.body, actor(req))
      res.json({ data: result })
    } catch (err) {
      handleUploadError(err, res, 'Failed to sign attachment upload part')
    }
  },
)

importAttachmentUploadRouter.post(
  '/complete',
  validate(importAttachmentUploadCompleteSchema),
  async (req: AuthRequest, res: Response) => {
    try {
      const result = await completeImportAttachmentUpload(req.body, actor(req))
      res.json({ data: result })
    } catch (err) {
      handleUploadError(err, res, 'Failed to complete attachment upload')
    }
  },
)

importAttachmentUploadRouter.post(
  '/abort',
  validate(importAttachmentUploadAbortSchema),
  async (req: AuthRequest, res: Response) => {
    try {
      await abortImportAttachmentUpload(req.body, actor(req))
      res.status(204).send()
    } catch (err) {
      handleUploadError(err, res, 'Failed to abort attachment upload')
    }
  },
)

function actor(req: AuthRequest) {
  return { userId: req.user!.userId, role: req.user!.role }
}

function handleUploadError(err: unknown, res: Response, fallback: string) {
  if (err instanceof ImportAttachmentUploadError) {
    const status = err.code === 'NOT_FOUND' ? 404 : err.code === 'STORAGE_ERROR' ? 502 : 400
    res.status(status).json({ error: { code: err.code, message: err.message } })
    return
  }
  logger.error(err)
  res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: fallback } })
}
