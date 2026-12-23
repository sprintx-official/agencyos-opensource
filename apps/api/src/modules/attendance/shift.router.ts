import { Router, type Response } from 'express'
import { authenticate, type AuthRequest } from '../../shared/middleware/auth'
import { clientGate } from '../../shared/middleware/client-gate'
import { requireRole } from '../../shared/middleware/roles'
import { validate } from '../../shared/middleware/validate'
import { logger } from '../../shared/lib/logger'
import { createShiftSchema, updateShiftSchema } from '@agencyos/validation'
import * as service from './shift.service'

export const shiftRouter = Router()
shiftRouter.use(authenticate)
shiftRouter.use(clientGate({ allow: 'team-only' }))

shiftRouter.get('/', async (_req: AuthRequest, res: Response) => {
  try {
    const shifts = await service.listActiveShifts()
    res.json({ data: shifts })
  } catch (err) {
    logger.error({ err }, 'list active shifts failed')
    res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to list shifts' } })
  }
})

shiftRouter.get('/admin', requireRole('HR', 'OWNER'), async (_req: AuthRequest, res: Response) => {
  try {
    const shifts = await service.listAllShiftsWithCounts()
    res.json({ data: shifts })
  } catch (err) {
    logger.error({ err }, 'list all shifts failed')
    res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to list shifts' } })
  }
})

shiftRouter.post(
  '/',
  requireRole('HR', 'OWNER'),
  validate(createShiftSchema),
  async (req: AuthRequest, res: Response) => {
    try {
      const shift = await service.createShift(req.body)
      res.status(201).json({ data: shift })
    } catch (err) {
      logger.error({ err }, 'create shift failed')
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to create shift' } })
    }
  },
)

shiftRouter.patch(
  '/:id',
  requireRole('HR', 'OWNER'),
  validate(updateShiftSchema),
  async (req: AuthRequest, res: Response) => {
    try {
      const shift = await service.updateShift(req.params.id as string, req.body)
      res.json({ data: shift })
    } catch (err) {
      logger.error({ err }, 'update shift failed')
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to update shift' } })
    }
  },
)

shiftRouter.delete('/:id', requireRole('HR', 'OWNER'), async (req: AuthRequest, res: Response) => {
  try {
    await service.deleteShift(req.params.id as string)
    res.status(204).end()
  } catch (err) {
    const status = (err as { status?: number }).status ?? 500
    if (status === 409) {
      res.status(409).json({
        error: { code: 'SHIFT_IN_USE', message: (err as Error).message },
      })
      return
    }
    logger.error({ err }, 'delete shift failed')
    res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to delete shift' } })
  }
})
