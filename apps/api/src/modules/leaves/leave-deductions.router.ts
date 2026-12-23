import { Router, type Response } from 'express'
import { z } from 'zod'
import { createLeaveDeductionSchema, leaveDeductionsQuerySchema } from '@agencyos/validation'
import type { AuthRequest } from '../../shared/middleware/auth'
import { requireRole } from '../../shared/middleware/roles'
import { validate } from '../../shared/middleware/validate'
import { logger } from '../../shared/lib/logger'
import { LeaveError } from './leave-error'
import * as deductions from './leave-deduction.service'

const idParamsSchema = z.object({ id: z.string().uuid() })

export const leaveDeductionsRouter = Router()
leaveDeductionsRouter.use(requireRole('OWNER', 'HR'))

function fail(err: unknown, res: Response, op: string): void {
  if (err instanceof LeaveError) {
    const status = err.code === 'NOT_FOUND' ? 404 : 400
    res.status(status).json({ error: { code: err.code, message: err.message } })
    return
  }
  logger.error({ err }, `${op} failed`)
  res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: `${op} failed` } })
}

leaveDeductionsRouter.get(
  '/',
  validate(leaveDeductionsQuerySchema, 'query'),
  async (req: AuthRequest, res: Response) => {
    try {
      const { userId } = req.query as z.infer<typeof leaveDeductionsQuerySchema>
      res.json({ data: await deductions.listDeductions(userId) })
    } catch (err) {
      fail(err, res, 'List leave deductions')
    }
  },
)

leaveDeductionsRouter.post(
  '/',
  validate(createLeaveDeductionSchema),
  async (req: AuthRequest, res: Response) => {
    try {
      res.status(201).json({ data: await deductions.createDeduction(req.body, req.user!.userId) })
    } catch (err) {
      fail(err, res, 'Create leave deduction')
    }
  },
)

leaveDeductionsRouter.delete(
  '/:id',
  validate(idParamsSchema, 'params'),
  async (req: AuthRequest, res: Response) => {
    try {
      await deductions.deleteDeduction(req.params.id as string)
      res.status(204).end()
    } catch (err) {
      fail(err, res, 'Delete leave deduction')
    }
  },
)
