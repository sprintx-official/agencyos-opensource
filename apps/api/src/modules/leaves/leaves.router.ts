import { z } from 'zod'
import { todayLocalDate } from '../attendance/attendance.service'
import {
  listAnniversaryAllocations,
  upsertAnniversaryAllocation,
} from './leave-anniversary-allocation'
import { parseLeaveDate } from './leaves.policy'
import { getLeaveDetails } from './leave-history'
import { Router, type Response } from 'express'
import { authenticate, type AuthRequest } from '../../shared/middleware/auth'
import { requireRole } from '../../shared/middleware/roles'
import { validate } from '../../shared/middleware/validate'
import { logger } from '../../shared/lib/logger'
import {
  applyLeaveSchema,
  approveLeaveSchema,
  rejectLeaveSchema,
  upsertAllocationSchema,
  yearQuerySchema,
  requestsListQuerySchema,
  requestsStatusQuerySchema,
  adminApprovedLeaveSchema,
} from '@agencyos/validation'
import * as svc from './leaves.service'
import * as approval from './leaves.approval.service'
import * as admin from './leaves.admin.service'
import * as approvedAdmin from './leaves.admin-approved.service'
import * as notify from './leaves.notifications'
import { LeaveError } from './leaves.service'
import { leaveDeductionsRouter } from './leave-deductions.router'

const allocationsQuerySchema = z.object({
  userId: z.string().min(1),
  year: z.coerce.number().finite(),
})
const balanceQuerySchema = yearQuerySchema.partial().extend({ asOf: z.iso.date().optional() })
const anniversaryAllocationsQuerySchema = z.object({
  userId: z.string().uuid(),
  asOf: z.iso.date().optional(),
})
const upsertAnniversaryAllocationSchema = upsertAllocationSchema
  .omit({ year: true })
  .extend({ periodStart: z.iso.date() })

const requestIdParamsSchema = z.object({ id: z.string().uuid() })

export const leavesRouter = Router()
leavesRouter.use(authenticate)
leavesRouter.use('/deductions', leaveDeductionsRouter)

async function notifySafely(op: string, run: () => Promise<void>): Promise<void> {
  try {
    await run()
  } catch (err) {
    logger.error({ err, op }, 'leave notification failed')
  }
}

function handleLeaveError(err: unknown, res: Response): boolean {
  if (err instanceof LeaveError) {
    const status =
      err.code === 'NOT_FOUND'
        ? 404
        : err.code === 'FORBIDDEN'
          ? 403
          : err.code === 'OVERLAP' || err.code === 'WORK_LOGGED' || err.code === 'ACTIVE_CHECK_IN'
            ? 409
            : 400
    res.status(status).json({ error: { code: err.code, message: err.message } })
    return true
  }
  return false
}

leavesRouter.get(
  '/balance',
  validate(balanceQuerySchema, 'query'),
  async (req: AuthRequest, res: Response) => {
    const { year, asOf } = req.query as unknown as z.infer<typeof balanceQuerySchema>
    const { userId } = req.user!
    try {
      const data =
        year === undefined
          ? await svc.getBalanceOnDate(userId, asOf ? parseLeaveDate(asOf) : undefined)
          : await svc.getBalance(userId, year)
      res.json({ data })
    } catch (err) {
      if (!handleLeaveError(err, res)) throw err
    }
  },
)

leavesRouter.get(
  '/my-requests',
  validate(requestsStatusQuerySchema, 'query'),
  async (req: AuthRequest, res: Response) => {
    const { status } = req.query as unknown as z.infer<typeof requestsStatusQuerySchema>
    res.json({ data: await svc.listMyRequests(req.user!.userId, { status }) })
  },
)

leavesRouter.post('/apply', validate(applyLeaveSchema), async (req: AuthRequest, res: Response) => {
  try {
    const created = await svc.applyLeave(req.user!.userId, req.body)
    res.status(201).json({ data: created })
    await notifySafely('leave_requested', () => notify.notifyLeaveRequested(created))
  } catch (err) {
    if (handleLeaveError(err, res)) return
    logger.error({ err }, 'apply leave failed')
    res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Apply failed' } })
  }
})

leavesRouter.post(
  '/admin/approved',
  requireRole('OWNER', 'HR'),
  validate(adminApprovedLeaveSchema),
  async (req: AuthRequest, res: Response) => {
    try {
      const created = await approvedAdmin.createApprovedLeave(req.user!.userId, req.body)
      res.status(201).json({ data: created })
    } catch (err) {
      if (handleLeaveError(err, res)) return
      logger.error({ err }, 'create approved leave failed')
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Create failed' } })
    }
  },
)

leavesRouter.patch(
  '/admin/approved/:id',
  requireRole('OWNER', 'HR'),
  validate(adminApprovedLeaveSchema),
  async (req: AuthRequest, res: Response) => {
    try {
      const updated = await approvedAdmin.updateApprovedLeave(
        req.user!.userId,
        req.params.id as string,
        req.body,
      )
      res.json({ data: updated })
    } catch (err) {
      if (handleLeaveError(err, res)) return
      logger.error({ err }, 'update approved leave failed')
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Update failed' } })
    }
  },
)

leavesRouter.post('/:id/cancel', async (req: AuthRequest, res: Response) => {
  try {
    await svc.cancelMyRequest(req.user!.userId, req.params.id as string)
    res.status(204).end()
  } catch (err) {
    if (handleLeaveError(err, res)) return
    logger.error({ err }, 'cancel leave failed')
    res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Cancel failed' } })
  }
})

leavesRouter.get(
  '/inbox',
  validate(requestsStatusQuerySchema, 'query'),
  async (req: AuthRequest, res: Response) => {
    const { status } = req.query as unknown as z.infer<typeof requestsStatusQuerySchema>
    res.json({ data: await svc.listInbox(req.user!.userId, { status }) })
  },
)

leavesRouter.get('/inbox/meta', async (req: AuthRequest, res: Response) => {
  res.json({ data: await svc.getInboxMeta(req.user!.userId) })
})

leavesRouter.post('/:id/manager-approve', async (req: AuthRequest, res: Response) => {
  try {
    const after = await approval.managerApproveRequest(req.user!.userId, req.params.id as string)
    res.json({ data: after })
    await notifySafely('leave_manager_approved', () => notify.notifyLeaveManagerApproved(after))
  } catch (err) {
    if (handleLeaveError(err, res)) return
    logger.error({ err }, 'manager endorse failed')
    res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Endorse failed' } })
  }
})

leavesRouter.post(
  '/:id/manager-reject',
  validate(rejectLeaveSchema),
  async (req: AuthRequest, res: Response) => {
    try {
      const after = await approval.managerRejectRequest(
        req.user!.userId,
        req.params.id as string,
        req.body.decisionNote,
      )
      res.json({ data: after })
      await notifySafely('leave_manager_rejected', () => notify.notifyLeaveRejected(after))
    } catch (err) {
      if (handleLeaveError(err, res)) return
      logger.error({ err }, 'manager reject failed')
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Reject failed' } })
    }
  },
)

leavesRouter.post(
  '/:id/approve',
  validate(approveLeaveSchema),
  async (req: AuthRequest, res: Response) => {
    try {
      const after = await approval.approveRequest(
        req.user!.userId,
        req.params.id as string,
        req.body.type,
      )
      res.json({ data: after })
      await notifySafely('leave_approved', () => notify.notifyLeaveApproved(after))
    } catch (err) {
      if (handleLeaveError(err, res)) return
      logger.error({ err }, 'approve leave failed')
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Approve failed' } })
    }
  },
)

leavesRouter.post(
  '/:id/reject',
  validate(rejectLeaveSchema),
  async (req: AuthRequest, res: Response) => {
    try {
      const after = await approval.rejectRequest(
        req.user!.userId,
        req.params.id as string,
        req.body.decisionNote,
      )
      res.json({ data: after })
      await notifySafely('leave_rejected', () => notify.notifyLeaveRejected(after))
    } catch (err) {
      if (handleLeaveError(err, res)) return
      logger.error({ err }, 'reject leave failed')
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Reject failed' } })
    }
  },
)

leavesRouter.get(
  '/requests',
  requireRole('OWNER', 'HR'),
  validate(requestsListQuerySchema, 'query'),
  async (req: AuthRequest, res: Response) => {
    res.json({
      data: await admin.listAllRequests(
        req.query as unknown as z.infer<typeof requestsListQuerySchema>,
      ),
    })
  },
)

leavesRouter.get(
  '/allocations',
  requireRole('OWNER', 'HR'),
  validate(allocationsQuerySchema, 'query'),
  async (req: AuthRequest, res: Response) => {
    const { userId, year } = req.query as unknown as z.infer<typeof allocationsQuerySchema>
    res.json({ data: await admin.listAllocations(userId, year) })
  },
)

leavesRouter.put(
  '/allocations',
  requireRole('OWNER', 'HR'),
  validate(upsertAllocationSchema),
  async (req: AuthRequest, res: Response) => {
    res.json({ data: await admin.upsertAllocation(req.body) })
  },
)

leavesRouter.get(
  '/anniversary-allocations',
  requireRole('OWNER', 'HR'),
  validate(anniversaryAllocationsQuerySchema, 'query'),
  async (req: AuthRequest, res: Response) => {
    const { userId, asOf } = req.query as unknown as z.infer<
      typeof anniversaryAllocationsQuerySchema
    >
    try {
      res.json({
        data: await listAnniversaryAllocations(
          userId,
          asOf ? parseLeaveDate(asOf) : todayLocalDate(),
        ),
      })
    } catch (err) {
      if (!handleLeaveError(err, res)) throw err
    }
  },
)

leavesRouter.put(
  '/anniversary-allocations',
  requireRole('OWNER', 'HR'),
  validate(upsertAnniversaryAllocationSchema),
  async (req: AuthRequest, res: Response) => {
    try {
      res.json({ data: await upsertAnniversaryAllocation(req.body) })
    } catch (err) {
      if (!handleLeaveError(err, res)) throw err
    }
  },
)

leavesRouter.post(
  '/:id/admin-cancel',
  requireRole('OWNER', 'HR'),
  async (req: AuthRequest, res: Response) => {
    try {
      const after = await approval.cancelDecidedRequest(req.user!.userId, req.params.id as string)
      res.json({ data: after })
      await notifySafely('leave_cancelled', () => notify.notifyLeaveCancelled(after))
    } catch (err) {
      if (handleLeaveError(err, res)) return
      logger.error({ err }, 'cancel decided leave failed')
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Cancel failed' } })
    }
  },
)

leavesRouter.delete('/:id', requireRole('OWNER', 'HR'), async (req: AuthRequest, res: Response) => {
  try {
    await approval.deleteCancelledRequest(req.user!.userId, req.params.id as string)
    res.status(204).end()
  } catch (err) {
    if (handleLeaveError(err, res)) return
    logger.error({ err }, 'delete cancelled leave failed')
    res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Delete failed' } })
  }
})

leavesRouter.post(
  '/:id/revoke',
  requireRole('OWNER', 'HR'),
  async (req: AuthRequest, res: Response) => {
    try {
      const after = await approval.revokeApproved(req.user!.userId, req.params.id as string)
      res.json({ data: after })
      await notifySafely('leave_revoked', () => notify.notifyLeaveRevoked(after))
    } catch (err) {
      if (handleLeaveError(err, res)) return
      logger.error({ err }, 'revoke leave failed')
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Revoke failed' } })
    }
  },
)

leavesRouter.get(
  '/requests/:id',
  requireRole('OWNER', 'HR'),
  validate(requestIdParamsSchema, 'params'),
  async (req: AuthRequest, res: Response) => {
    try {
      res.json({ data: await getLeaveDetails(req.params.id as string) })
    } catch (err) {
      if (handleLeaveError(err, res)) return
      logger.error({ err }, 'load leave details failed')
      res
        .status(500)
        .json({ error: { code: 'INTERNAL_ERROR', message: 'Could not load leave details' } })
    }
  },
)
