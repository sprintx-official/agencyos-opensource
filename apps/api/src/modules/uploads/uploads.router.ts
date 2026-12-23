import { Router, Request, Response, NextFunction } from 'express'
import multer from 'multer'
import { authenticate } from '../../shared/middleware/auth'
import { clientGate, type ClientGateRequest } from '../../shared/middleware/client-gate'
import { validate } from '../../shared/middleware/validate'
import { badRequest } from '../../shared/lib/http-error'
import { upload } from './uploads.multer'
import { importAttachmentUploadRouter } from './import-attachment-upload.router'
import { importAttachmentsBodySchema, uploadBodySchema } from './uploads.schema'
import {
  assertMessageTargetsAccess,
  assertUploadTargetAccess,
  storeAttachments,
} from './uploads.service'

export const uploadRouter = Router()
uploadRouter.use(authenticate)
uploadRouter.use(clientGate({ allow: 'both' }))
uploadRouter.use('/import-attachments/uploads', importAttachmentUploadRouter)

function requireFiles(req: Request): Express.Multer.File[] {
  const files = req.files as Express.Multer.File[] | undefined
  if (!files || files.length === 0) throw badRequest('BAD_REQUEST', 'No files provided')
  return files
}

uploadRouter.post(
  '/',
  upload.array('files', 20),
  validate(uploadBodySchema),
  async (req: ClientGateRequest, res: Response) => {
    const files = requireFiles(req)
    const { userId, role } = req.user!
    const target = await assertUploadTargetAccess(
      { userId, role, clientProjectIds: req.clientProjectIds },
      req.body,
    )
    res.status(201).json({ data: await storeAttachments(files, userId, target) })
  },
)

uploadRouter.post(
  '/import-attachments',
  clientGate({ allow: 'team-only' }),
  upload.array('files', 50),
  validate(importAttachmentsBodySchema),
  async (req: ClientGateRequest, res: Response) => {
    const files = requireFiles(req)
    const { userId, role } = req.user!
    const { messageIds, ...rawTarget } = req.body
    const actor = { userId, role }
    const target = await assertUploadTargetAccess(actor, rawTarget)
    await assertMessageTargetsAccess(actor, messageIds)
    res.status(201).json({ data: await storeAttachments(files, userId, target, messageIds) })
  },
)

uploadRouter.use((err: Error, _req: Request, res: Response, next: NextFunction) => {
  if (err instanceof multer.MulterError) {
    const messages: Record<string, string> = {
      LIMIT_FILE_SIZE: 'File exceeds the 100 MB size limit',
      LIMIT_FILE_COUNT: 'Too many files in one request',
      // multer raises LIMIT_UNEXPECTED_FILE when array(field, maxCount) is exceeded
      LIMIT_UNEXPECTED_FILE: 'Too many files in one request',
    }
    res
      .status(400)
      .json({ error: { code: 'UPLOAD_ERROR', message: messages[err.code] || err.message } })
    return
  }
  next(err)
})
