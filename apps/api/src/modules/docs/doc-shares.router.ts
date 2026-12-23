import { Router, Response, NextFunction } from 'express'
import { AuthRequest } from '../../shared/middleware/auth'
import { validate } from '../../shared/middleware/validate'
import { shareDocSchema, updateDocShareSchema, enablePublicLinkSchema } from '@agencyos/validation'
import { logger } from '../../shared/lib/logger'
import * as docsService from './docs.service'

export const docShareRouter = Router({ mergeParams: true })

// Mounted at /docs/:docId so router-level middleware would run for unrelated
// sibling routes (e.g. GET /docs/:docId). Gate per-route instead.
function teamOnly(req: AuthRequest, res: Response, next: NextFunction) {
  if (req.user?.role === 'CLIENT') {
    res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Not allowed' } })
    return
  }
  next()
}

async function requireDocCreator(req: AuthRequest, res: Response, message: string) {
  const { allowed, permission } = await docsService.canAccessDoc(
    req.user!.userId,
    req.params.docId as string,
    req.user!.role,
  )
  if (!allowed || permission !== 'CREATOR') {
    res.status(403).json({ error: { code: 'FORBIDDEN', message } })
    return false
  }
  return true
}

docShareRouter.post(
  '/share',
  teamOnly,
  validate(shareDocSchema),
  async (req: AuthRequest, res: Response) => {
    try {
      const canShare = await requireDocCreator(
        req,
        res,
        'Only the document creator or an owner can share this document',
      )
      if (!canShare) return
      await docsService.shareDoc(req.params.docId as string, req.body.users)
      const doc = await docsService.getDoc(req.params.docId as string)
      res.json({ data: doc })
    } catch (err) {
      logger.error(err)
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to share doc' } })
    }
  },
)

docShareRouter.put(
  '/share/:userId',
  teamOnly,
  validate(updateDocShareSchema),
  async (req: AuthRequest, res: Response) => {
    try {
      const canManage = await requireDocCreator(
        req,
        res,
        'Only the document creator or an owner can change access',
      )
      if (!canManage) return
      await docsService.updateShare(
        req.params.docId as string,
        req.params.userId as string,
        req.body.permission,
      )
      res.json({ data: { message: 'Share updated' } })
    } catch (err) {
      logger.error(err)
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to update share' } })
    }
  },
)

docShareRouter.delete('/share/:userId', teamOnly, async (req: AuthRequest, res: Response) => {
  try {
    const canManage = await requireDocCreator(
      req,
      res,
      'Only the document creator or an owner can remove access',
    )
    if (!canManage) return
    await docsService.removeShare(req.params.docId as string, req.params.userId as string)
    res.json({ data: { message: 'Share removed' } })
  } catch (err) {
    logger.error(err)
    res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to remove share' } })
  }
})

docShareRouter.post(
  '/public',
  teamOnly,
  validate(enablePublicLinkSchema),
  async (req: AuthRequest, res: Response) => {
    try {
      const canManage = await requireDocCreator(
        req,
        res,
        'Only the document creator or an owner can manage the public link',
      )
      if (!canManage) return
      const result = await docsService.enablePublicLink(
        req.params.docId as string,
        req.body.password,
      )
      res.json({ data: result })
    } catch (err) {
      logger.error(err)
      res
        .status(500)
        .json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to enable public link' } })
    }
  },
)

docShareRouter.delete('/public', teamOnly, async (req: AuthRequest, res: Response) => {
  try {
    const canManage = await requireDocCreator(
      req,
      res,
      'Only creator or owner can manage public link',
    )
    if (!canManage) return
    await docsService.disablePublicLink(req.params.docId as string)
    res.json({ data: { message: 'Public link disabled' } })
  } catch (err) {
    logger.error(err)
    res
      .status(500)
      .json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to disable public link' } })
  }
})
