import { Router, type Response } from 'express'
import { DeleteObjectCommand } from '@aws-sdk/client-s3'
import { authenticate, type AuthRequest } from '../../shared/middleware/auth'
import { requireRole } from '../../shared/middleware/roles'
import { validate } from '../../shared/middleware/validate'
import { logger } from '../../shared/lib/logger'
import { R2_BUCKET, s3, uploadFile } from '../../shared/lib/storage'
import { upload } from '../uploads/uploads.multer'
import { validatedQuery } from '../_shared/validated-query'
import {
  assetIdParamSchema,
  assetImageIdParamSchema,
  assetUserIdParamSchema,
  assignAssetSchema,
  createAssetSchema,
  listAssetsQuerySchema,
  returnAssetSchema,
  serviceStateSchema,
  updateAssetSchema,
} from '@agencyos/validation'
import * as svc from './assets.service'
import { AssetsError } from './assets.service'

export const assetsRouter = Router()
assetsRouter.use(authenticate)
assetsRouter.use(requireRole('OWNER', 'HR'))

async function rollbackUploadedKeys(keys: string[]): Promise<void> {
  await Promise.all(
    keys.map(async (key) => {
      try {
        await s3.send(new DeleteObjectCommand({ Bucket: R2_BUCKET, Key: key }))
      } catch (err) {
        logger.warn({ err, key }, 'Failed to rollback asset image')
      }
    }),
  )
}

async function rollbackCreatedImages(assetId: string, imageIds: string[]): Promise<void> {
  await Promise.all(
    imageIds.map(async (imageId) => {
      try {
        await svc.deleteAssetImage(assetId, imageId)
      } catch (err) {
        logger.warn({ err, assetId, imageId }, 'Failed to rollback asset image row')
      }
    }),
  )
}

function handleAssetsError(err: unknown, res: Response): boolean {
  if (err instanceof AssetsError) {
    const status = err.code === 'NOT_FOUND' ? 404 : err.code === 'CONFLICT' ? 409 : 400
    res.status(status).json({ error: { code: err.code, message: err.message } })
    return true
  }
  return false
}

assetsRouter.get(
  '/',
  validate(listAssetsQuerySchema, 'query'),
  async (req: AuthRequest, res: Response) => {
    try {
      res.json({ data: await svc.listAssets(validatedQuery(req, listAssetsQuerySchema)) })
    } catch (err) {
      if (handleAssetsError(err, res)) return
      logger.error({ err }, 'list assets failed')
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Fetch failed' } })
    }
  },
)

assetsRouter.get(
  '/by-user/:userId',
  validate(assetUserIdParamSchema, 'params'),
  async (req: AuthRequest, res: Response) => {
    try {
      res.json({ data: await svc.getAssetsByUser(req.params.userId as string) })
    } catch (err) {
      if (handleAssetsError(err, res)) return
      logger.error({ err }, 'get assets by user failed')
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Fetch failed' } })
    }
  },
)

assetsRouter.get(
  '/:id',
  validate(assetIdParamSchema, 'params'),
  async (req: AuthRequest, res: Response) => {
    try {
      res.json({ data: await svc.getAsset(req.params.id as string) })
    } catch (err) {
      if (handleAssetsError(err, res)) return
      logger.error({ err }, 'get asset failed')
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Fetch failed' } })
    }
  },
)

assetsRouter.post('/', validate(createAssetSchema), async (req: AuthRequest, res: Response) => {
  try {
    const created = await svc.createAsset(req.user!.userId, req.body)
    res.status(201).json({ data: created })
  } catch (err) {
    if (handleAssetsError(err, res)) return
    logger.error({ err }, 'create asset failed')
    res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Create failed' } })
  }
})

assetsRouter.patch(
  '/:id',
  validate(assetIdParamSchema, 'params'),
  validate(updateAssetSchema),
  async (req: AuthRequest, res: Response) => {
    try {
      res.json({ data: await svc.updateAsset(req.params.id as string, req.body) })
    } catch (err) {
      if (handleAssetsError(err, res)) return
      logger.error({ err }, 'update asset failed')
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Update failed' } })
    }
  },
)

assetsRouter.post(
  '/:id/images',
  validate(assetIdParamSchema, 'params'),
  upload.array('images', 8),
  async (req: AuthRequest, res: Response) => {
    const files = (req.files as Express.Multer.File[] | undefined) ?? []
    if (files.length === 0) {
      res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'No images provided' } })
      return
    }
    if (files.some((file) => !file.mimetype.startsWith('image/'))) {
      res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'Only images are allowed' } })
      return
    }

    const uploadedKeys: string[] = []
    const createdImageIds: string[] = []

    try {
      const uploads = []

      for (const file of files) {
        const uploaded = await uploadFile(file.buffer, file.originalname, file.mimetype, 'assets')
        uploadedKeys.push(uploaded.storageKey)
        uploads.push({
          fileName: file.originalname,
          fileSize: file.size,
          mimeType: file.mimetype,
          storageKey: uploaded.storageKey,
          storageUrl: uploaded.storageUrl,
        })
      }

      const created = await svc.attachAssetImages(req.params.id as string, uploads)
      createdImageIds.push(...created.map((image) => image.id))
      const asset = await svc.getAsset(req.params.id as string)

      res.status(201).json({ data: asset })
    } catch (err) {
      await rollbackCreatedImages(req.params.id as string, createdImageIds)
      await rollbackUploadedKeys(uploadedKeys)
      if (handleAssetsError(err, res)) return
      logger.error({ err }, 'upload asset images failed')
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Upload failed' } })
    }
  },
)

assetsRouter.delete(
  '/:id/images/:imageId',
  validate(assetImageIdParamSchema, 'params'),
  async (req: AuthRequest, res: Response) => {
    try {
      const removed = await svc.deleteAssetImage(
        req.params.id as string,
        req.params.imageId as string,
      )
      if (removed.storageKey) {
        try {
          await s3.send(new DeleteObjectCommand({ Bucket: R2_BUCKET, Key: removed.storageKey }))
        } catch (err) {
          logger.warn({ err, storageKey: removed.storageKey }, 'Failed to delete asset image')
        }
      }
      res.json({ data: removed })
    } catch (err) {
      if (handleAssetsError(err, res)) return
      logger.error({ err }, 'delete asset image failed')
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Delete failed' } })
    }
  },
)

assetsRouter.post(
  '/:id/assign',
  validate(assetIdParamSchema, 'params'),
  validate(assignAssetSchema),
  async (req: AuthRequest, res: Response) => {
    try {
      const updated = await svc.assignAsset(req.user!.userId, req.params.id as string, req.body)
      res.json({ data: updated })
    } catch (err) {
      if (handleAssetsError(err, res)) return
      logger.error({ err }, 'assign asset failed')
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Assign failed' } })
    }
  },
)

assetsRouter.post(
  '/:id/return',
  validate(assetIdParamSchema, 'params'),
  validate(returnAssetSchema),
  async (req: AuthRequest, res: Response) => {
    try {
      const updated = await svc.returnAsset(req.user!.userId, req.params.id as string, req.body)
      res.json({ data: updated })
    } catch (err) {
      if (handleAssetsError(err, res)) return
      logger.error({ err }, 'return asset failed')
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Return failed' } })
    }
  },
)

assetsRouter.post(
  '/:id/service-state',
  validate(assetIdParamSchema, 'params'),
  validate(serviceStateSchema),
  async (req: AuthRequest, res: Response) => {
    try {
      const updated = await svc.setServiceState(
        req.user!.userId,
        req.params.id as string,
        req.body.state,
      )
      res.json({ data: updated })
    } catch (err) {
      if (handleAssetsError(err, res)) return
      logger.error({ err }, 'set asset service-state failed')
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Update failed' } })
    }
  },
)

assetsRouter.delete(
  '/:id',
  validate(assetIdParamSchema, 'params'),
  async (req: AuthRequest, res: Response) => {
    try {
      res.json({ data: await svc.deleteAsset(req.params.id as string) })
    } catch (err) {
      if (handleAssetsError(err, res)) return
      logger.error({ err }, 'delete asset failed')
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Delete failed' } })
    }
  },
)
