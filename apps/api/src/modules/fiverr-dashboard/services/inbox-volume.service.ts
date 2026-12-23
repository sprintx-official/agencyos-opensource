import { prisma } from '../../../shared/lib/prisma'
import { fiverrCohortWhere, type ResolvedFilters } from '../fiverr-dashboard.helpers'

interface InboxVolume {
  points: Array<{ date: string; count: number }>
}

function dateKey(date: Date): string {
  return date.toISOString().slice(0, 10)
}

export async function getInboxVolume(filters: ResolvedFilters): Promise<InboxVolume> {
  const accounts = await prisma.account.findMany({
    where: fiverrCohortWhere(filters),
    select: { contactedAt: true },
  })
  const counts = new Map<string, number>()

  for (const account of accounts) {
    if (!account.contactedAt) continue
    const date = dateKey(account.contactedAt)
    counts.set(date, (counts.get(date) ?? 0) + 1)
  }

  const points: InboxVolume['points'] = []
  const cursor = new Date(filters.from)
  cursor.setUTCHours(0, 0, 0, 0)

  while (cursor <= filters.to) {
    const date = dateKey(cursor)
    points.push({ date, count: counts.get(date) ?? 0 })
    cursor.setUTCDate(cursor.getUTCDate() + 1)
  }

  return { points }
}
