import webpush from 'web-push'
import type { PushSubscription } from '@prisma/client'
import { prisma } from '../../shared/lib/prisma'
import { logger } from '../../shared/lib/logger'
import { emptyPushSendResult, type PushPayload, type PushSendResult } from './push-types'

const publicKey = process.env.VAPID_PUBLIC_KEY ?? ''
const privateKey = process.env.VAPID_PRIVATE_KEY ?? ''
const subject = process.env.VAPID_SUBJECT ?? ''

const webPushConfigured = Boolean(publicKey && privateKey && subject)

if (webPushConfigured) {
  webpush.setVapidDetails(subject, publicKey, privateKey)
} else {
  logger.warn('Web Push disabled: VAPID_* env missing')
}

export async function sendToUser(
  userId: string,
  payload: PushPayload,
  { web = true }: { web?: boolean } = {},
): Promise<PushSendResult> {
  if (!web) return emptyPushSendResult()
  const subs = (await prisma.pushSubscription.findMany({ where: { userId } })) as PushSubscription[]
  if (subs.length === 0) return emptyPushSendResult()
  return sendWeb(subs, payload)
}

async function sendWeb(subs: PushSubscription[], payload: PushPayload): Promise<PushSendResult> {
  const result = emptyPushSendResult(subs.length)
  if (!webPushConfigured || subs.length === 0) return result
  await Promise.allSettled(
    subs.map(async (s) => {
      if (!s.p256dh || !s.auth) {
        result.failed += 1
        return
      }
      result.attempted += 1
      try {
        await webpush.sendNotification(
          { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
          JSON.stringify(payload),
        )
        result.sent += 1
        await prisma.pushSubscription.update({
          where: { id: s.id },
          data: { lastUsedAt: new Date() },
        })
      } catch (err: unknown) {
        const status = (err as { statusCode?: number }).statusCode
        if (status === 404 || status === 410) {
          result.invalidated += 1
          await prisma.pushSubscription.delete({ where: { id: s.id } }).catch(() => {})
        } else {
          result.failed += 1
          logger.warn({ err, subId: s.id }, 'web-push send failed')
        }
      }
    }),
  )
  return result
}
