import { Router, Response } from 'express'
import { z } from 'zod'
import { AuthRequest } from '../../shared/middleware/auth'
import { validate } from '../../shared/middleware/validate'
import { attachFileToTask, detachFileFromTask, listTaskAttachments } from './attachments.service'

export const attachmentsRouter = Router({ mergeParams: true })

const attachFileSchema = z.object({ attachmentId: z.string().min(1) })

attachmentsRouter.get('/', async (req: AuthRequest, res: Response) => {
  res.json({ data: await listTaskAttachments(req.params.id as string) })
})

attachmentsRouter.post('/', validate(attachFileSchema), async (req: AuthRequest, res: Response) => {
  const attachment = await attachFileToTask(
    { userId: req.user!.userId, role: req.user!.role },
    req.params.id as string,
    req.body.attachmentId,
  )
  res.json({ data: attachment })
})

attachmentsRouter.delete('/:attachmentId', async (req: AuthRequest, res: Response) => {
  const attachmentId = req.params.attachmentId as string
  await detachFileFromTask(req.user!.userId, req.params.id as string, attachmentId)
  res.json({ data: { id: attachmentId } })
})
