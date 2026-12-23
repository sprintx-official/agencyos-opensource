import { prisma } from '../../shared/lib/prisma'
import type { SubscribeBody, UnsubscribeBody } from '@agencyos/validation'

export async function subscribe(userId: string, body: SubscribeBody) {
  return prisma.pushSubscription.upsert({
    where: { endpoint: body.endpoint },
    create: {
      userId,
      endpoint: body.endpoint,
      p256dh: body.keys.p256dh,
      auth: body.keys.auth,
      userAgent: body.userAgent ?? null,
    },
    update: { userId, lastUsedAt: new Date(), userAgent: body.userAgent ?? null },
  })
}

export async function unsubscribe(userId: string, body: UnsubscribeBody) {
  return prisma.pushSubscription.deleteMany({
    where: { userId, endpoint: body.endpointOrToken },
  })
}
