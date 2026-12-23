import { Router, Response } from 'express'
import { AuthRequest } from '../../shared/middleware/auth'
import { validate } from '../../shared/middleware/validate'
import {
  createChecklistItemSchema,
  updateChecklistItemSchema,
  reorderChecklistSchema,
} from '@agencyos/validation'
import {
  createChecklistItem,
  deleteChecklistItem,
  reorderChecklist,
  updateChecklistItem,
} from './checklist.service'

export const checklistRouter = Router({ mergeParams: true })

checklistRouter.post(
  '/',
  validate(createChecklistItemSchema),
  async (req: AuthRequest, res: Response) => {
    const item = await createChecklistItem(req.user!.userId, req.params.id as string, req.body)
    res.status(201).json({ data: item })
  },
)

checklistRouter.put(
  '/:itemId',
  validate(updateChecklistItemSchema),
  async (req: AuthRequest, res: Response) => {
    const item = await updateChecklistItem(
      req.user!.userId,
      req.params.id as string,
      req.params.itemId as string,
      req.body,
    )
    res.json({ data: item })
  },
)

checklistRouter.delete('/:itemId', async (req: AuthRequest, res: Response) => {
  const itemId = req.params.itemId as string
  await deleteChecklistItem(req.user!.userId, req.params.id as string, itemId)
  res.json({ data: { id: itemId } })
})

checklistRouter.patch(
  '/reorder',
  validate(reorderChecklistSchema),
  async (req: AuthRequest, res: Response) => {
    await reorderChecklist(req.user!.userId, req.params.id as string, req.body.items)
    res.json({ data: { success: true } })
  },
)
