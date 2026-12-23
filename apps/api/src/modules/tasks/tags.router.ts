import { Router, Response } from 'express'
import { addTaskTagSchema } from '@agencyos/validation'
import { AuthRequest } from '../../shared/middleware/auth'
import { validate } from '../../shared/middleware/validate'
import { addTaskTag, removeTaskTag } from './tags.service'

export const tagsRouter = Router({ mergeParams: true })

tagsRouter.post('/', validate(addTaskTagSchema), async (req: AuthRequest, res: Response) => {
  const taskTag = await addTaskTag(req.user!.userId, req.params.id as string, req.body.tagId)
  res.status(201).json({ data: taskTag })
})

tagsRouter.delete('/:tagId', async (req: AuthRequest, res: Response) => {
  const taskId = req.params.id as string
  const tagId = req.params.tagId as string
  await removeTaskTag(req.user!.userId, taskId, tagId)
  res.json({ data: { taskId, tagId } })
})
