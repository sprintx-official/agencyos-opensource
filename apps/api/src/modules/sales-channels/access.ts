import { Prisma } from '@prisma/client'
import { prisma } from '../../shared/lib/prisma'
import { forbidden, notFound } from '../../shared/lib/http-error'

export type ChannelUser = { userId: string; role: string }

export function channelAccessWhere(id: string): Prisma.SalesChannelWhereInput {
  return {
    id,
    deletedAt: null,
  }
}

export async function assertChannelAccess(id: string) {
  const channel = await prisma.salesChannel.findFirst({ where: channelAccessWhere(id) })
  if (!channel) throw notFound('Sales channel not found')
  return channel
}

export function assertOwnerIdAssignable(ownerId: string | null | undefined, user: ChannelUser) {
  if (
    (user.role === 'BD' || user.role === 'BD_MANAGER') &&
    ownerId != null &&
    ownerId !== user.userId
  ) {
    throw forbidden('BD users may only assign channels to themselves')
  }
}
