import { Router, type Response } from 'express'
import { z } from 'zod'
import type { AuthRequest } from '../../shared/middleware/auth'
import { validate } from '../../shared/middleware/validate'
import {
  attachFileToOpportunity,
  detachFileFromOpportunity,
  listOpportunityAttachments,
} from './opportunity-attachments.service'

export const opportunityAttachmentsRouter = Router({ mergeParams: true })

const attachFileSchema = z.object({ attachmentId: z.string().min(1) })

opportunityAttachmentsRouter.get('/', async (req: AuthRequest, res: Response) => {
  res.json({ data: await listOpportunityAttachments(req.params.id as string) })
})

opportunityAttachmentsRouter.post(
  '/',
  validate(attachFileSchema),
  async (req: AuthRequest, res: Response) => {
    const attachment = await attachFileToOpportunity(
      { userId: req.user!.userId, role: req.user!.role },
      req.params.id as string,
      req.body.attachmentId,
    )
    res.json({ data: attachment })
  },
)

opportunityAttachmentsRouter.delete('/:attachmentId', async (req: AuthRequest, res: Response) => {
  const attachmentId = req.params.attachmentId as string
  await detachFileFromOpportunity(req.user!.userId, req.params.id as string, attachmentId)
  res.json({ data: { id: attachmentId } })
})
