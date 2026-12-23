import { Router, Response } from 'express'
import { AuthRequest } from '../../shared/middleware/auth'
import { validate } from '../../shared/middleware/validate'
import { createDocTagSchema, updateDocTagSchema, shareDocSchema } from '@agencyos/validation'
import { logger } from '../../shared/lib/logger'
import { withSignedAvatars } from '../../shared/middleware/sign-avatars'
import * as docsService from './docs.service'
import { findTag, listTagShares } from './docs.tags.service'

export const docTagRouter = Router()

docTagRouter.use((req: AuthRequest, res: Response, next) => {
  if (req.user?.role === 'CLIENT') {
    res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Not allowed' } })
    return
  }
  next()
})

async function requireTagAccess(req: AuthRequest, res: Response, action: string) {
  const tag = await findTag(req.params.tagId as string)
  if (!tag) {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Tag not found' } })
    return null
  }
  if (tag.createdById !== req.user!.userId && req.user!.role !== 'OWNER') {
    res
      .status(403)
      .json({ error: { code: 'FORBIDDEN', message: `Only tag creator or owner can ${action}` } })
    return null
  }
  return tag
}

docTagRouter.get('/', async (req: AuthRequest, res: Response) => {
  try {
    const tags = await docsService.listTags(req.user!.userId, req.user!.role)
    res.json({ data: tags })
  } catch (err) {
    logger.error(err)
    res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to list tags' } })
  }
})

docTagRouter.post('/', validate(createDocTagSchema), async (req: AuthRequest, res: Response) => {
  try {
    const tag = await docsService.createTag(req.user!.userId, req.body.name, req.body.color)
    res.status(201).json({ data: tag })
  } catch (err: unknown) {
    if (
      err instanceof Error &&
      'code' in err &&
      (err as Record<string, unknown>).code === 'P2002'
    ) {
      res.status(409).json({ error: { code: 'CONFLICT', message: 'Tag name already exists' } })
      return
    }
    logger.error(err)
    res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to create tag' } })
  }
})

docTagRouter.put(
  '/:tagId',
  validate(updateDocTagSchema),
  async (req: AuthRequest, res: Response) => {
    try {
      const tag = await requireTagAccess(req, res, 'edit')
      if (!tag) return
      const updated = await docsService.updateTag(req.params.tagId as string, req.body)
      res.json({ data: updated })
    } catch (err) {
      logger.error(err)
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to update tag' } })
    }
  },
)

docTagRouter.delete('/:tagId', async (req: AuthRequest, res: Response) => {
  try {
    const tag = await requireTagAccess(req, res, 'delete')
    if (!tag) return
    await docsService.deleteTag(req.params.tagId as string)
    res.json({ data: { message: 'Tag deleted' } })
  } catch (err) {
    logger.error(err)
    res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to delete tag' } })
  }
})

docTagRouter.get('/:tagId/shares', async (req: AuthRequest, res: Response) => {
  try {
    const tag = await requireTagAccess(req, res, 'view shares')
    if (!tag) return
    const shares = await listTagShares(req.params.tagId as string)
    res.json({ data: await withSignedAvatars(shares) })
  } catch (err) {
    logger.error(err)
    res
      .status(500)
      .json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to list tag shares' } })
  }
})

docTagRouter.post(
  '/:tagId/share',
  validate(shareDocSchema),
  async (req: AuthRequest, res: Response) => {
    try {
      const tag = await requireTagAccess(req, res, 'share')
      if (!tag) return
      await docsService.shareTag(req.params.tagId as string, req.body.users)
      res.json({ data: { message: 'Tag shared' } })
    } catch (err) {
      logger.error(err)
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to share tag' } })
    }
  },
)

docTagRouter.delete('/:tagId/share/:userId', async (req: AuthRequest, res: Response) => {
  try {
    const tag = await requireTagAccess(req, res, 'manage shares')
    if (!tag) return
    await docsService.removeTagShare(req.params.tagId as string, req.params.userId as string)
    res.json({ data: { message: 'Tag share removed' } })
  } catch (err) {
    logger.error(err)
    res
      .status(500)
      .json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to remove tag share' } })
  }
})
