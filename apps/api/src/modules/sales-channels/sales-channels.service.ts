import type { Prisma } from '@prisma/client'
import { prisma } from '../../shared/lib/prisma'
import { withSignedAvatars } from '../../shared/middleware/sign-avatars'
import { notFound } from '../../shared/lib/http-error'
import {
  assertChannelAccess,
  assertOwnerIdAssignable,
  channelAccessWhere,
  type ChannelUser,
} from './access'

const channelInclude = {
  owner: { select: { id: true, firstName: true, lastName: true, avatarUrl: true } },
}

type AnalyticsInput = {
  channelId: string
  date: string
  impressions?: number | null
  clicks?: number | null
  conversions?: number | null
  spend?: number | null
  metadata?: Prisma.InputJsonValue | null
}

export async function upsertChannelAnalytics(user: ChannelUser, input: AnalyticsInput) {
  const { channelId, date, impressions, clicks, conversions, spend, metadata } = input
  await assertChannelAccess(channelId)

  const analyticsDate = new Date(date)
  const values = {
    impressions: impressions ?? null,
    clicks: clicks ?? null,
    conversions: conversions ?? null,
    spend: spend ?? null,
    metadata: metadata ?? undefined,
  }
  return prisma.channelAnalytics.upsert({
    where: { channelId_date: { channelId, date: analyticsDate } },
    create: { channelId, date: analyticsDate, createdById: user.userId, ...values },
    update: values,
  })
}

export async function listSalesChannels(filters: {
  type?: string
  platform?: string
  status?: string
}) {
  const where = {
    deletedAt: null,
    ...(filters.type && { type: filters.type }),
    ...(filters.platform && { platform: filters.platform }),
    ...(filters.status && { status: filters.status }),
  }

  const channels = await prisma.salesChannel.findMany({
    where,
    include: channelInclude,
    orderBy: { createdAt: 'desc' },
  })
  return withSignedAvatars(channels)
}

export async function getSalesChannel(id: string) {
  const channel = await prisma.salesChannel.findFirst({
    where: channelAccessWhere(id),
    include: { ...channelInclude, analytics: { orderBy: { date: 'desc' }, take: 90 } },
  })
  if (!channel) throw notFound('Sales channel not found')
  return withSignedAvatars(channel)
}

type ChannelInput = {
  name: string
  type: string
  platform: string
  url?: string
  status?: string
  ownerId?: string | null
}

export async function createSalesChannel(user: ChannelUser, input: ChannelInput) {
  const { name, type, platform, url, status, ownerId } = input
  assertOwnerIdAssignable(ownerId, user)

  const channel = await prisma.salesChannel.create({
    data: {
      name,
      type,
      platform,
      url: url || null,
      status: status || 'ACTIVE',
      ownerId: ownerId || user.userId,
    },
    include: channelInclude,
  })
  return withSignedAvatars(channel)
}

export async function updateSalesChannel(
  user: ChannelUser,
  id: string,
  input: Partial<ChannelInput>,
) {
  await assertChannelAccess(id)
  const { name, type, platform, url, status, ownerId } = input
  if (ownerId !== undefined) assertOwnerIdAssignable(ownerId, user)

  const channel = await prisma.salesChannel.update({
    where: { id },
    data: {
      ...(name !== undefined && { name }),
      ...(type !== undefined && { type }),
      ...(platform !== undefined && { platform }),
      ...(url !== undefined && { url: url || null }),
      ...(status !== undefined && { status }),
      ...(ownerId !== undefined && { ownerId }),
    },
    include: channelInclude,
  })
  return withSignedAvatars(channel)
}

export async function deleteSalesChannel(id: string) {
  await assertChannelAccess(id)
  await prisma.salesChannel.update({ where: { id }, data: { deletedAt: new Date() } })
}
