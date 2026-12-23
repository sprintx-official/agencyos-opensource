import { Router, Response } from 'express'
import { shareFileSchema, enablePublicFileSchema } from '@agencyos/validation'
import { authenticate } from '../../shared/middleware/auth'
import { clientGate, type ClientGateRequest } from '../../shared/middleware/client-gate'
import { validate } from '../../shared/middleware/validate'
import { notFound } from '../../shared/lib/http-error'
import { listFilesQuerySchema } from './files.schema'
import { listFileChildren, listProjectFilesForActor } from './files.access.service'
import {
  listFiles,
  getFile,
  getFileWithShares,
  softDeleteFile,
  projectFileExtraction,
  type FileWithIncludes,
} from './files.list.service'
import * as sharingService from './files.sharing.service'
import { resolveFileUrl } from './files.url.service'
import { requireFileAccess, requireFileManager } from './files.middleware'
import { getFileContent } from './files.content'

export const fileRouter = Router()

fileRouter.use(authenticate)
fileRouter.use(clientGate({ allow: 'both' }))

const teamOnly = clientGate({ allow: 'team-only' })

fileRouter.get(
  '/',
  validate(listFilesQuerySchema, 'query'),
  async (req: ClientGateRequest, res: Response) => {
    const q = req.query as Record<string, string | number | undefined>
    const result = await listFiles({
      userId: req.user!.userId,
      role: req.user!.role,
      accountId: q.accountId as string | undefined,
      projectId: q.projectId as string | undefined,
      deliverableId: q.deliverableId as string | undefined,
      fileType: q.type as string | undefined,
      search: q.search as string | undefined,
      sort: q.sort as string | undefined,
      extractionStatus: q.extractionStatus as string | undefined,
      page: q.page as number,
      limit: q.limit as number,
      clientProjectIds: req.clientProjectIds,
    })
    res.json(result)
  },
)

fileRouter.get('/:id', requireFileAccess, async (req: ClientGateRequest, res: Response) => {
  const file = await getFile(req.params.id as string)
  if (!file) throw notFound('File not found')
  res.json({ data: projectFileExtraction(file) })
})

fileRouter.get(
  '/:id/children',
  requireFileAccess,
  async (req: ClientGateRequest, res: Response) => {
    const children = (await listFileChildren(req.params.id as string)) as FileWithIncludes[]
    res.json({ data: children.map((c) => projectFileExtraction(c)) })
  },
)

fileRouter.get(
  '/:id/download',
  requireFileAccess,
  async (req: ClientGateRequest, res: Response) => {
    const { url, expiresAt } = await resolveFileUrl(req.params.id as string, 'download')
    res.json({ data: { downloadUrl: url, expiresAt } })
  },
)

fileRouter.get('/:id/preview', requireFileAccess, async (req: ClientGateRequest, res: Response) => {
  const { url, expiresAt } = await resolveFileUrl(req.params.id as string, 'preview')
  res.json({ data: { previewUrl: url, expiresAt } })
})

fileRouter.get('/:id/content', getFileContent)

fileRouter.delete(
  '/:id',
  requireFileManager('Insufficient permissions to delete this file'),
  async (req: ClientGateRequest, res: Response) => {
    await softDeleteFile(req.params.id as string)
    res.json({ message: 'File deleted' })
  },
)

fileRouter.post(
  '/:id/share',
  teamOnly,
  validate(shareFileSchema),
  requireFileManager('Only uploader or owner can share'),
  async (req: ClientGateRequest, res: Response) => {
    await sharingService.shareFile(req.params.id as string, req.body.users)
    res.json({ data: await getFileWithShares(req.params.id as string) })
  },
)

fileRouter.delete(
  '/:id/share/:userId',
  teamOnly,
  requireFileManager('Only uploader or owner can manage shares'),
  async (req: ClientGateRequest, res: Response) => {
    await sharingService.removeFileShare(req.params.id as string, req.params.userId as string)
    res.json({ data: { message: 'Share removed' } })
  },
)

fileRouter.post(
  '/:id/public',
  teamOnly,
  validate(enablePublicFileSchema),
  requireFileManager('Only uploader or owner can manage public link'),
  async (req: ClientGateRequest, res: Response) => {
    const result = await sharingService.enableFilePublicLink(
      req.params.id as string,
      req.body.password,
    )
    res.json({ data: result })
  },
)

fileRouter.delete(
  '/:id/public',
  teamOnly,
  requireFileManager('Only uploader or owner can manage public link'),
  async (req: ClientGateRequest, res: Response) => {
    await sharingService.disableFilePublicLink(req.params.id as string)
    res.json({ data: { message: 'Public link disabled' } })
  },
)

export const projectFilesRouter = Router()
projectFilesRouter.use(authenticate)
projectFilesRouter.use(clientGate({ allow: 'both' }))

projectFilesRouter.get('/:projectId/files', async (req: ClientGateRequest, res: Response) => {
  const data = await listProjectFilesForActor({
    userId: req.user!.userId,
    role: req.user!.role,
    projectId: req.params.projectId as string,
    search: req.query.search as string | undefined,
    allProjects: req.query.allProjects === 'true',
    clientProjectIds: req.clientProjectIds,
  })
  res.json({ data })
})
