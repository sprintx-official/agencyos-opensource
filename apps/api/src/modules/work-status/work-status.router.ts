import { Router, type Response } from 'express'
import type { UserRole } from '@prisma/client'
import { authenticate, type AuthRequest } from '../../shared/middleware/auth'
import { clientGate } from '../../shared/middleware/client-gate'
import { requireRole } from '../../shared/middleware/roles'
import { validate } from '../../shared/middleware/validate'
import { logger } from '../../shared/lib/logger'
import { withSignedAvatars } from '../../shared/middleware/sign-avatars'
import {
  addBenchForMemberSchema,
  bulkBenchConfirmSchema,
  bulkBenchPreviewSchema,
  declareBenchSchema,
  overrideWorkDaySchema,
  reviewWorkRequestSchema,
} from '@agencyos/validation'
import {
  TeamAccessError,
  assertLeadsTeam,
} from '../team-lead-dashboard/team-lead-dashboard.service'
import * as service from './work-status.service'
import * as benchService from './work-status-bench.service'
import { previewBulkBench } from './work-status-bulk-preview.service'
import { confirmBulkBench } from './work-status-bulk-confirm'
import { COMPANY_TZ_OFFSET_MINUTES } from '../attendance/shift.service'

export const workStatusRouter = Router()
workStatusRouter.use(authenticate)
workStatusRouter.use(clientGate({ allow: 'team-only' }))

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/

function today(): string {
  return new Date(Date.now() + COMPANY_TZ_OFFSET_MINUTES * 60_000).toISOString().slice(0, 10)
}

function handleError(err: unknown, res: Response, message: string) {
  if (err instanceof service.WorkStatusError) {
    const status = { NOT_FOUND: 404, VALIDATION: 400, FORBIDDEN: 403, CONFLICT: 409 }[err.code]
    res.status(status).json({ error: { code: err.code, message: err.message } })
    return
  }
  if (err instanceof TeamAccessError) {
    res.status(403).json({ error: { code: 'FORBIDDEN', message: err.message } })
    return
  }
  logger.error({ err }, message)
  res.status(500).json({ error: { code: 'INTERNAL_ERROR', message } })
}

function parseDate(raw: unknown): string | null {
  const value = String(raw || '')
  return DATE_RE.test(value) ? value : null
}

workStatusRouter.get('/me/today', async (req: AuthRequest, res: Response) => {
  try {
    const data = await service.syncWorkDayStatus(req.user!.userId, today())
    res.json({ data })
  } catch (err) {
    handleError(err, res, 'Failed to fetch work status')
  }
})

workStatusRouter.get('/me', async (req: AuthRequest, res: Response) => {
  const date = parseDate(req.query.date)
  if (!date) {
    res.status(400).json({ error: { code: 'INVALID_PARAMS', message: 'date is required' } })
    return
  }
  try {
    const data = await service.syncWorkDayStatus(req.user!.userId, date)
    res.json({ data })
  } catch (err) {
    handleError(err, res, 'Failed to fetch work status')
  }
})

workStatusRouter.post(
  '/bench-requests',
  validate(declareBenchSchema),
  async (req: AuthRequest, res: Response) => {
    try {
      const data = await service.declareBench(req.user!.userId, req.body)
      res.status(201).json({ data })
    } catch (err) {
      handleError(err, res, 'Failed to declare bench')
    }
  },
)

workStatusRouter.post(
  '/team-bench',
  validate(addBenchForMemberSchema),
  async (req: AuthRequest, res: Response) => {
    try {
      const data = await benchService.addBenchForMember(
        { userId: req.user!.userId, role: req.user!.role as UserRole },
        req.body.userId,
        req.body,
      )
      res.status(201).json({ data })
    } catch (err) {
      handleError(err, res, 'Failed to add bench')
    }
  },
)

workStatusRouter.post(
  '/bulk/preview',
  validate(bulkBenchPreviewSchema),
  async (req: AuthRequest, res: Response) => {
    try {
      const data = await previewBulkBench(
        { userId: req.user!.userId, role: req.user!.role as UserRole },
        req.body,
      )
      res.json({ data: await withSignedAvatars(data) })
    } catch (err) {
      handleError(err, res, 'Failed to preview bench entries')
    }
  },
)

workStatusRouter.post(
  '/bulk/confirm',
  validate(bulkBenchConfirmSchema),
  async (req: AuthRequest, res: Response) => {
    try {
      const data = await confirmBulkBench(
        { userId: req.user!.userId, role: req.user!.role as UserRole },
        req.body,
      )
      res.json({ data })
    } catch (err) {
      handleError(err, res, 'Failed to confirm bench entries')
    }
  },
)

workStatusRouter.get('/review-queue', async (req: AuthRequest, res: Response) => {
  const teamId = String(req.query.teamId || '')
  const date = parseDate(req.query.date)
  if (!teamId || !date) {
    res.status(400).json({ error: { code: 'INVALID_PARAMS', message: 'teamId and date required' } })
    return
  }
  try {
    await assertLeadsTeam(req.user!.userId, req.user!.role, teamId)
    const data = await service.listReviewQueue(teamId, date)
    res.json({ data: await withSignedAvatars(data) })
  } catch (err) {
    handleError(err, res, 'Failed to fetch review queue')
  }
})

workStatusRouter.patch(
  '/bench-requests/:id/review',
  validate(reviewWorkRequestSchema),
  async (req: AuthRequest, res: Response) => {
    try {
      const data = await benchService.reviewBenchRequest(
        { userId: req.user!.userId, role: req.user!.role as UserRole },
        req.params.id as string,
        req.body,
      )
      res.json({ data })
    } catch (err) {
      handleError(err, res, 'Failed to review bench')
    }
  },
)

workStatusRouter.get(
  '/exceptions',
  requireRole('OWNER', 'HR'),
  async (req: AuthRequest, res: Response) => {
    const date = parseDate(req.query.date)
    if (!date) {
      res.status(400).json({ error: { code: 'INVALID_PARAMS', message: 'date is required' } })
      return
    }
    try {
      const data = await service.listExceptions(date)
      res.json({ data: await withSignedAvatars(data) })
    } catch (err) {
      handleError(err, res, 'Failed to fetch work exceptions')
    }
  },
)

workStatusRouter.patch(
  '/days/:id/override',
  requireRole('OWNER', 'HR'),
  validate(overrideWorkDaySchema),
  async (req: AuthRequest, res: Response) => {
    try {
      const data = await service.overrideWorkDay(
        { userId: req.user!.userId, role: req.user!.role as UserRole },
        req.params.id as string,
        req.body,
      )
      res.json({ data })
    } catch (err) {
      handleError(err, res, 'Failed to override work day')
    }
  },
)
