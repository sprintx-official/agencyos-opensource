import { prisma } from '../../shared/lib/prisma'
import { HttpError, notFound } from '../../shared/lib/http-error'
import { assertChannelAccess } from './access'

function analyticsWhere(channelId: string, startDate?: string, endDate?: string) {
  return {
    channelId,
    ...((startDate || endDate) && {
      date: {
        ...(startDate && { gte: new Date(startDate) }),
        ...(endDate && { lte: new Date(endDate) }),
      },
    }),
  }
}

export async function listAnalyticsEntries(
  channelId: string,
  query: { startDate?: string; endDate?: string; page: number; limit: number },
) {
  const { startDate, endDate, page, limit } = query
  await assertChannelAccess(channelId)

  const where = analyticsWhere(channelId, startDate, endDate)
  const [analytics, total] = await Promise.all([
    prisma.channelAnalytics.findMany({
      where,
      orderBy: { date: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.channelAnalytics.count({ where }),
  ])
  return { analytics, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } }
}

export async function updateAnalyticsEntry(
  channelId: string,
  analyticsId: string,
  input: { date?: string } & Record<string, unknown>,
) {
  await assertChannelAccess(channelId)
  const existing = await prisma.channelAnalytics.findFirst({
    where: { id: analyticsId, channelId },
  })
  if (!existing) throw notFound('Analytics entry not found')

  const data = { ...input, ...(input.date !== undefined ? { date: new Date(input.date) } : {}) }
  try {
    return await prisma.channelAnalytics.update({ where: { id: analyticsId }, data })
  } catch (error) {
    if ((error as { code?: string }).code === 'P2002') {
      throw new HttpError(409, 'CONFLICT', 'Analytics already exists for this date')
    }
    throw error
  }
}

export async function listAnalytics(channelId: string, startDate?: string, endDate?: string) {
  await assertChannelAccess(channelId)
  return prisma.channelAnalytics.findMany({
    where: analyticsWhere(channelId, startDate, endDate),
    orderBy: { date: 'desc' },
  })
}

export async function getAnalyticsSummary(channelId: string, startDate?: string, endDate?: string) {
  await assertChannelAccess(channelId)
  const where = analyticsWhere(channelId, startDate, endDate)
  const [aggregate, count] = await Promise.all([
    prisma.channelAnalytics.aggregate({
      where,
      _sum: { impressions: true, clicks: true, conversions: true, spend: true },
    }),
    prisma.channelAnalytics.count({ where }),
  ])
  return {
    totalImpressions: aggregate._sum.impressions ?? 0,
    totalClicks: aggregate._sum.clicks ?? 0,
    totalConversions: aggregate._sum.conversions ?? 0,
    totalSpend: aggregate._sum.spend ?? 0,
    days: count,
  }
}
