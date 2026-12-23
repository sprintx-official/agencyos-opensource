import { prisma } from '../../shared/lib/prisma'
import { logger } from '../../shared/lib/logger'
import { forbidden } from '../../shared/lib/http-error'
import {
  canViewUserHours,
  generateCsv,
  getExportEntries,
  getWeeklyHours,
} from './hours-sheet.service'

type Viewer = { userId: string; role: string }

export async function getUserHoursForViewer(
  viewer: Viewer,
  targetUserId: string,
  weekStart: string,
  projectId?: string,
  accountId?: string,
) {
  const access = await canViewUserHours(viewer.userId, viewer.role, targetUserId)
  if (!access.allowed) {
    logger.warn(
      { callerId: viewer.userId, targetUserId, callerRole: viewer.role },
      'Denied access to user hours',
    )
    throw forbidden('Access denied')
  }

  const result = await getWeeklyHours(targetUserId, weekStart, projectId, accountId)
  if (!access.projectScope) return result

  const scopeSet = new Set(access.projectScope)
  const rows = result.rows.filter((row) => scopeSet.has(row.projectId))
  const dailyTotals: Record<string, number> = {}
  for (const row of rows) {
    for (const [date, hours] of Object.entries(row.days)) {
      dailyTotals[date] = (dailyTotals[date] ?? 0) + hours
    }
  }
  const weekTotal = Object.values(dailyTotals).reduce((sum, h) => sum + h, 0)

  return { ...result, rows, dailyTotals, weekTotal, benchDays: {}, benchTotal: 0 }
}

export async function buildHoursExport(
  viewer: Viewer,
  requestedUserId: string | undefined,
  weekStart: string,
  weekEnd: string,
) {
  const targetUserId = requestedUserId ?? viewer.userId
  let projectScope: string[] | undefined

  if (targetUserId !== viewer.userId) {
    const access = await canViewUserHours(viewer.userId, viewer.role, targetUserId)
    if (!access.allowed) throw forbidden('Access denied')
    projectScope = access.projectScope
  }

  const entries = await getExportEntries(targetUserId, weekStart, weekEnd, projectScope)
  const user = await prisma.user.findUniqueOrThrow({
    where: { id: targetUserId },
    select: { firstName: true, lastName: true },
  })

  return {
    csv: generateCsv(entries),
    filename: `hours-${user.firstName.toLowerCase()}-${user.lastName.toLowerCase()}-${weekStart}-${weekEnd}.csv`,
  }
}
