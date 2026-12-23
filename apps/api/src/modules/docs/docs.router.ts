import { Router, Request, Response, NextFunction } from 'express'
import multer from 'multer'
import { authenticate } from '../../shared/middleware/auth'
import { clientGate, type ClientGateRequest } from '../../shared/middleware/client-gate'
import { validate } from '../../shared/middleware/validate'
import { createDocSchema, updateDocSchema, assignDocTagSchema } from '@agencyos/validation'
import { logger } from '../../shared/lib/logger'
import { logActivity } from '../../shared/lib/activity'
import * as docsService from './docs.service'
import { docTagRouter } from './doc-tags.router'
import { docShareRouter } from './doc-shares.router'
import { docsImportRouter } from './docs.import.router'
import { documentHistoryRouter } from './document-history.router'

export const docRouter = Router()
docRouter.use(authenticate)
docRouter.use(clientGate({ allow: 'both' }))

docRouter.use('/tags', docTagRouter)
docRouter.use('/:docId/history', documentHistoryRouter)
docRouter.use('/:docId', docShareRouter)
docRouter.use('/', docsImportRouter)

docRouter.get('/:docId/children', async (req: ClientGateRequest, res: Response) => {
  try {
    const { allowed } = await docsService.canAccessDoc(
      req.user!.userId,
      req.params.docId as string,
      req.user!.role,
      req.clientProjectIds,
    )
    if (!allowed) {
      res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Doc not found' } })
      return
    }
    const children = await docsService.getDocChildren(
      req.params.docId as string,
      req.user!.userId,
      req.user!.role,
      req.clientProjectIds,
    )
    res.json({ data: children })
  } catch (err) {
    logger.error(err)
    res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to get children' } })
  }
})

docRouter.get('/:docId/breadcrumbs', async (req: ClientGateRequest, res: Response) => {
  try {
    const { allowed } = await docsService.canAccessDoc(
      req.user!.userId,
      req.params.docId as string,
      req.user!.role,
      req.clientProjectIds,
    )
    if (!allowed) {
      res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Doc not found' } })
      return
    }
    const crumbs = await docsService.getDocBreadcrumbs(req.params.docId as string)
    res.json({ data: crumbs })
  } catch (err) {
    logger.error(err)
    res
      .status(500)
      .json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to get breadcrumbs' } })
  }
})

docRouter.get('/', async (req: ClientGateRequest, res: Response) => {
  try {
    const take = Math.min(parseInt(req.query.take as string) || 50, 100)
    const skip = parseInt(req.query.skip as string) || 0
    const rawTagIds = req.query.tagIds
    const tagIds = Array.isArray(rawTagIds)
      ? (rawTagIds as string[])
      : typeof rawTagIds === 'string'
        ? rawTagIds.split(',').filter(Boolean)
        : undefined
    const { docs, total } = await docsService.listAccessibleDocs({
      userId: req.user!.userId,
      userRole: req.user!.role,
      tagId: req.query.tagId as string | undefined,
      tagIds,
      projectId:
        req.query.allAccessible === 'true'
          ? undefined
          : (req.query.projectId as string | undefined),
      accountId: req.query.accountId as string | undefined,
      deliverableId: req.query.deliverableId as string | undefined,
      createdById: req.query.createdById as string | undefined,
      search: req.query.search as string | undefined,
      isPinned:
        req.query.isPinned === 'true' ? true : req.query.isPinned === 'false' ? false : undefined,
      createdByMe: req.query.createdByMe === 'true',
      sharedWithMe: req.query.sharedWithMe === 'true',
      take,
      skip,
      clientProjectIds: req.clientProjectIds,
    })
    res.json({ data: docs, meta: { total, take, skip } })
  } catch (err) {
    logger.error(err)
    res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to list docs' } })
  }
})

docRouter.get('/:docId', async (req: ClientGateRequest, res: Response) => {
  try {
    const { allowed, permission } = await docsService.canAccessDoc(
      req.user!.userId,
      req.params.docId as string,
      req.user!.role,
      req.clientProjectIds,
    )
    if (!allowed) {
      res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Doc not found' } })
      return
    }
    const doc = await docsService.getDoc(req.params.docId as string)
    if (!doc) {
      res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Doc not found' } })
      return
    }
    await docsService.recordView(req.params.docId as string, req.user!.userId)
    res.json({ data: { ...doc, accessPermission: permission } })
  } catch (err) {
    logger.error(err)
    res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to get doc' } })
  }
})

docRouter.post('/', validate(createDocSchema), async (req: ClientGateRequest, res: Response) => {
  try {
    if (req.user?.role === 'CLIENT' && !req.body.parentId) {
      const projectId = req.body.projectId as string | undefined
      if (!projectId || !(req.clientProjectIds ?? []).includes(projectId)) {
        res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Project not found' } })
        return
      }
    }
    if (req.body.parentId) {
      const { allowed } = await docsService.canAccessDoc(
        req.user!.userId,
        req.body.parentId,
        req.user!.role,
        req.clientProjectIds,
      )
      if (!allowed) {
        res.status(403).json({ error: { code: 'FORBIDDEN', message: 'No access to parent doc' } })
        return
      }
    }
    const isClient = req.user?.role === 'CLIENT'
    const doc = await docsService.createDoc(req.user!.userId, {
      title: req.body.title,
      content: req.body.content,
      projectId: req.body.projectId,
      accountId: isClient ? undefined : req.body.accountId,
      deliverableId: isClient ? undefined : req.body.deliverableId,
      isPinned: req.body.isPinned,
      tagIds: req.body.tagIds,
      shareWith: req.body.shareWith,
      parentId: req.body.parentId,
    })
    logActivity({
      userId: req.user!.userId,
      action: 'CREATED',
      entityType: 'DOC',
      entityId: doc.id,
      description: `Created doc "${doc.title}"`,
    })
    res.status(201).json({ data: doc })
  } catch (err) {
    if (err instanceof Error && err.message === 'MAX_PINNED') {
      res.status(400).json({ error: { code: 'LIMIT', message: 'Maximum 5 pinned docs reached' } })
      return
    }
    if (err instanceof Error && err.message === 'PARENT_NOT_FOUND') {
      res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Parent doc not found' } })
      return
    }
    if (err instanceof Error && err.message === 'MAX_DEPTH') {
      res.status(400).json({ error: { code: 'MAX_DEPTH', message: 'Maximum 3 levels of nesting' } })
      return
    }
    if (err instanceof Error && err.message === 'PROJECT_NOT_FOUND') {
      res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Project not found' } })
      return
    }
    logger.error(err)
    res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to create doc' } })
  }
})

docRouter.put(
  '/:docId',
  validate(updateDocSchema),
  async (req: ClientGateRequest, res: Response) => {
    try {
      const { allowed, permission } = await docsService.canAccessDoc(
        req.user!.userId,
        req.params.docId as string,
        req.user!.role,
        req.clientProjectIds,
      )
      if (!allowed || permission === 'VIEW') {
        res.status(403).json({ error: { code: 'FORBIDDEN', message: 'No edit permission' } })
        return
      }
      const doc = await docsService.updateDoc(
        req.user!.userId,
        req.params.docId as string,
        req.body,
      )
      res.json({ data: doc })
    } catch (err) {
      if (err instanceof Error && err.message === 'MAX_PINNED') {
        res.status(400).json({ error: { code: 'LIMIT', message: 'Maximum 5 pinned docs reached' } })
        return
      }
      if (err instanceof Error && err.message === 'CANNOT_LINK_SUBPAGE') {
        res.status(400).json({
          error: {
            code: 'CANNOT_LINK_SUBPAGE',
            message: 'Sub-pages inherit from the top-level doc',
          },
        })
        return
      }
      if (err instanceof Error && err.message === 'PROJECT_NOT_FOUND') {
        res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Project not found' } })
        return
      }
      logger.error(err)
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to update doc' } })
    }
  },
)

docRouter.delete('/:docId', async (req: ClientGateRequest, res: Response) => {
  try {
    const { allowed, permission } = await docsService.canAccessDoc(
      req.user!.userId,
      req.params.docId as string,
      req.user!.role,
      req.clientProjectIds,
    )
    if (!allowed || permission !== 'CREATOR') {
      res
        .status(403)
        .json({ error: { code: 'FORBIDDEN', message: 'Only creator or owner can delete' } })
      return
    }
    await docsService.deleteDoc(req.params.docId as string)
    logActivity({
      userId: req.user!.userId,
      action: 'DELETED',
      entityType: 'DOC',
      entityId: req.params.docId as string,
      description: 'Deleted doc',
    })
    res.json({ data: { message: 'Doc deleted' } })
  } catch (err) {
    logger.error(err)
    res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to delete doc' } })
  }
})

docRouter.post(
  '/:docId/tags',
  validate(assignDocTagSchema),
  async (req: ClientGateRequest, res: Response) => {
    try {
      const { allowed, permission } = await docsService.canAccessDoc(
        req.user!.userId,
        req.params.docId as string,
        req.user!.role,
        req.clientProjectIds,
      )
      if (!allowed || permission === 'VIEW') {
        res.status(403).json({ error: { code: 'FORBIDDEN', message: 'No edit permission' } })
        return
      }
      await docsService.assignTag(req.params.docId as string, req.body.tagId)
      const doc = await docsService.getDoc(req.params.docId as string)
      res.json({ data: doc })
    } catch (err: unknown) {
      if (
        err instanceof Error &&
        'code' in err &&
        (err as Record<string, unknown>).code === 'P2002'
      ) {
        res.status(409).json({ error: { code: 'CONFLICT', message: 'Tag already assigned' } })
        return
      }
      logger.error(err)
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to assign tag' } })
    }
  },
)

docRouter.delete('/:docId/tags/:tagId', async (req: ClientGateRequest, res: Response) => {
  try {
    const { allowed, permission } = await docsService.canAccessDoc(
      req.user!.userId,
      req.params.docId as string,
      req.user!.role,
      req.clientProjectIds,
    )
    if (!allowed || permission === 'VIEW') {
      res.status(403).json({ error: { code: 'FORBIDDEN', message: 'No edit permission' } })
      return
    }
    await docsService.removeTagFromDoc(req.params.docId as string, req.params.tagId as string)
    const doc = await docsService.getDoc(req.params.docId as string)
    res.json({ data: doc })
  } catch (err) {
    logger.error(err)
    res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to remove tag' } })
  }
})

docRouter.use((err: Error, _req: Request, res: Response, next: NextFunction) => {
  if (err instanceof multer.MulterError) {
    const msg = err.code === 'LIMIT_FILE_SIZE' ? 'File exceeds the 100 MB limit' : err.message
    res.status(400).json({ error: { code: 'UPLOAD_ERROR', message: msg } })
    return
  }
  next(err)
})
