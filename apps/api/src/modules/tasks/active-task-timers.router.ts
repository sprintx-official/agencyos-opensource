import { Router, Response } from 'express'
import { stopTaskTimerSchema } from '@agencyos/validation'
import { AuthRequest } from '../../shared/middleware/auth'
import { validate } from '../../shared/middleware/validate'
import { listActiveTimers, startTimer, stopTimer } from './active-task-timers.service'

export const activeTaskTimersRouter = Router({ mergeParams: true })

activeTaskTimersRouter.get('/active-timers', async (req: AuthRequest, res: Response) => {
  res.json({ data: await listActiveTimers(req.user!, req.params.id as string) })
})

activeTaskTimersRouter.post('/timer/start', async (req: AuthRequest, res: Response) => {
  const result = await startTimer(req.user!, req.params.id as string)
  if ('conflict' in result) {
    res.status(409).json({
      error: { code: 'CONFLICT', message: 'A timer is already running for this user' },
      data: result.conflict,
    })
    return
  }
  res.status(201).json({ data: result.timer })
})

activeTaskTimersRouter.post(
  '/timer/stop',
  validate(stopTaskTimerSchema),
  async (req: AuthRequest, res: Response) => {
    const entry = await stopTimer(req.user!, req.params.id as string, req.body.userId)
    res.status(201).json({ data: entry })
  },
)
