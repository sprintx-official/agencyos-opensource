import { Router, Response, NextFunction } from 'express'
import { AuthRequest } from '../../shared/middleware/auth'
import { validate } from '../../shared/middleware/validate'
import { createTaskTimeEntrySchema, updateTaskTimeEntrySchema } from '@agencyos/validation'
import { activeTaskTimersRouter } from './active-task-timers.router'
import {
  createTimeEntry,
  deleteTimeEntry,
  listTimeEntries,
  updateTimeEntry,
} from './time-entries.service'

export const timeEntriesRouter = Router({ mergeParams: true })

timeEntriesRouter.use((req: AuthRequest, res: Response, next: NextFunction) => {
  if (req.user?.role === 'CLIENT') {
    res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Not available' } })
    return
  }
  next()
})

timeEntriesRouter.get('/', async (req: AuthRequest, res: Response) => {
  res.json({ data: await listTimeEntries(req.user!, req.params.id as string) })
})

timeEntriesRouter.post(
  '/',
  validate(createTaskTimeEntrySchema),
  async (req: AuthRequest, res: Response) => {
    const entry = await createTimeEntry(req.user!, req.params.id as string, req.body)
    res.status(201).json({ data: entry })
  },
)

timeEntriesRouter.use(activeTaskTimersRouter)

timeEntriesRouter.put(
  '/:entryId',
  validate(updateTaskTimeEntrySchema),
  async (req: AuthRequest, res: Response) => {
    const updated = await updateTimeEntry(
      req.user!,
      req.params.id as string,
      req.params.entryId as string,
      req.body,
    )
    res.json({ data: updated })
  },
)

timeEntriesRouter.delete('/:entryId', async (req: AuthRequest, res: Response) => {
  await deleteTimeEntry(req.user!, req.params.id as string, req.params.entryId as string)
  res.json({ data: { message: 'Time entry deleted' } })
})
