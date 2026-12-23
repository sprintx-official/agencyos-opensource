import { Router, type NextFunction, type Request, type Response } from 'express'
import multer from 'multer'
import {
  portfolioAssetIdParamSchema,
  portfolioAssetParamSchema,
  portfolioAssetUploadSchema,
  portfolioEntryIdParamSchema,
  reorderPortfolioGallerySchema,
  updatePortfolioAssetSchema,
} from '@agencyos/validation'
import type { AuthRequest } from '../../shared/middleware/auth'
import { validate } from '../../shared/middleware/validate'
import { replacePortfolioAsset } from './portfolio-assets.service'
import {
  deletePortfolioAsset,
  reorderPortfolioGallery,
  rotatePortfolioShareToken,
  updatePortfolioAssetAlt,
} from './portfolio-asset-items.service'
import { portfolioUpload } from './portfolio-upload.multer'
import { handlePortfolioError } from './portfolio.router-error'

export const portfolioAssetsRouter = Router()

portfolioAssetsRouter.post(
  '/:id/assets/:role',
  validate(portfolioAssetParamSchema, 'params'),
  portfolioUpload.single('file'),
  async (req: AuthRequest, res) => {
    if (!req.file) {
      res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'File is required' } })
      return
    }
    try {
      const metadata = portfolioAssetUploadSchema.parse({ altText: req.body.altText })
      const asset = await replacePortfolioAsset(
        req.user!.userId,
        req.params.id as string,
        req.params.role as never,
        req.file,
        metadata.altText ?? null,
      )
      res.status(201).json({ data: asset })
    } catch (error) {
      handlePortfolioError(error, res, 'asset upload')
    }
  },
)

portfolioAssetsRouter.patch(
  '/:id/assets/item/:assetId',
  validate(portfolioAssetIdParamSchema, 'params'),
  validate(updatePortfolioAssetSchema),
  async (req, res) => {
    try {
      const { id, assetId } = req.params as { id: string; assetId: string }
      res.json({ data: await updatePortfolioAssetAlt(id, assetId, req.body.altText) })
    } catch (error) {
      handlePortfolioError(error, res, 'asset update')
    }
  },
)

portfolioAssetsRouter.delete(
  '/:id/assets/item/:assetId',
  validate(portfolioAssetIdParamSchema, 'params'),
  async (req, res) => {
    try {
      const { id, assetId } = req.params as { id: string; assetId: string }
      res.json({ data: await deletePortfolioAsset(id, assetId) })
    } catch (error) {
      handlePortfolioError(error, res, 'asset delete')
    }
  },
)

portfolioAssetsRouter.post(
  '/:id/gallery/reorder',
  validate(portfolioEntryIdParamSchema, 'params'),
  validate(reorderPortfolioGallerySchema),
  async (req, res) => {
    try {
      res.json({ data: await reorderPortfolioGallery(req.params.id as string, req.body.assetIds) })
    } catch (error) {
      handlePortfolioError(error, res, 'gallery reorder')
    }
  },
)

portfolioAssetsRouter.post(
  '/:id/share-token',
  validate(portfolioEntryIdParamSchema, 'params'),
  async (req, res) => {
    try {
      res.json({ data: await rotatePortfolioShareToken(req.params.id as string) })
    } catch (error) {
      handlePortfolioError(error, res, 'share token')
    }
  },
)

portfolioAssetsRouter.use(
  (error: Error, _req: Request, res: Response, next: NextFunction): void => {
    if (error instanceof multer.MulterError) {
      res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: error.message } })
      return
    }
    next(error)
  },
)
