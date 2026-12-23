import { Router, type Response } from 'express'
import type { AuthRequest } from '../../shared/middleware/auth'
import { authenticate } from '../../shared/middleware/auth'
import { clientGate } from '../../shared/middleware/client-gate'
import { requireRole } from '../../shared/middleware/roles'
import { validate } from '../../shared/middleware/validate'
import { createShareSchema } from '@agencyos/validation'
import { withSignedAvatars } from '../../shared/middleware/sign-avatars'
import {
  exportQuerySchema,
  weekQuerySchema,
  type ExportQuery,
  type WeekQuery,
} from './hours-sheet.schema'
import * as service from './hours-sheet.service'
import * as teamHoursService from './team-hours.service'
import { buildHoursExport, getUserHoursForViewer } from './hours-sheet.user-view.service'

export const hoursSheetRouter = Router()
hoursSheetRouter.use(authenticate)
hoursSheetRouter.use(clientGate({ allow: 'team-only' }))

hoursSheetRouter.get(
  '/me',
  validate(weekQuerySchema, 'query'),
  async (req: AuthRequest, res: Response) => {
    const { weekStart, projectId, accountId } = req.query as unknown as WeekQuery
    const data = await service.getWeeklyHours(req.user!.userId, weekStart, projectId, accountId)
    res.json({ data: await withSignedAvatars(data) })
  },
)

hoursSheetRouter.get('/viewable-users', async (req: AuthRequest, res: Response) => {
  const data = await service.getViewableUsers(req.user!.userId, req.user!.role)
  res.json({ data: await withSignedAvatars(data) })
})

hoursSheetRouter.get(
  '/team',
  requireRole('OWNER', 'HR'),
  validate(weekQuerySchema, 'query'),
  async (req: AuthRequest, res: Response) => {
    const { weekStart } = req.query as unknown as WeekQuery
    const data = await teamHoursService.getTeamHours(weekStart)
    res.json({ data: await withSignedAvatars(data) })
  },
)

hoursSheetRouter.get(
  '/user/:userId',
  validate(weekQuerySchema, 'query'),
  async (req: AuthRequest, res: Response) => {
    const { weekStart, projectId, accountId } = req.query as unknown as WeekQuery
    const data = await getUserHoursForViewer(
      req.user!,
      req.params.userId as string,
      weekStart,
      projectId,
      accountId,
    )
    res.json({ data: await withSignedAvatars(data) })
  },
)

hoursSheetRouter.get(
  '/export',
  validate(exportQuerySchema, 'query'),
  async (req: AuthRequest, res: Response) => {
    const { weekStart, weekEnd, userId } = req.query as unknown as ExportQuery
    const { csv, filename } = await buildHoursExport(req.user!, userId, weekStart, weekEnd)
    res.setHeader('Content-Type', 'text/csv')
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`)
    res.send(csv)
  },
)

hoursSheetRouter.get('/shares', requireRole('OWNER'), async (_req: AuthRequest, res: Response) => {
  res.json({ data: await withSignedAvatars(await service.listShares()) })
})

hoursSheetRouter.post(
  '/shares',
  requireRole('OWNER'),
  validate(createShareSchema),
  async (req: AuthRequest, res: Response) => {
    const { grantedToId, subjectUserIds } = req.body as {
      grantedToId: string
      subjectUserIds: string[]
    }
    await service.createShares(req.user!.userId, grantedToId, subjectUserIds)
    res.status(201).json({ data: null })
  },
)

hoursSheetRouter.delete(
  '/shares/:id',
  requireRole('OWNER'),
  async (req: AuthRequest, res: Response) => {
    await service.deleteShare(req.params.id as string)
    res.json({ data: null })
  },
)
