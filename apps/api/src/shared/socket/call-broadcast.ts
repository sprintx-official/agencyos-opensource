import { mayUse } from '../access/access-state'
import type { Server } from 'socket.io'
import type { CallIncomingEvent, CallIncomingCancelledEvent } from '@agencyos/types'
import type { ConversationLite } from '../lib/conversation-access'
import { logger } from '../lib/logger'
import { getConversationTeamMemberIds } from './conversation-broadcast'
import { sendToUser } from '../../modules/notifications/push-sender'
import {
  resolveHuddleConversationName,
  createRingingRecipients,
} from '../../modules/calls/calls.incoming.service'

interface ConversationNaming {
  title: string | null
  projectName: string | null
}

function uniqueUserIds(userIds: string[]): string[] {
  return [...new Set(userIds.filter(Boolean))]
}

function incomingCallTitle(payload: CallIncomingEvent): string {
  return payload.meetingId ? payload.conversationName : `${payload.startedBy.name} started a huddle`
}

function incomingCallBody(payload: CallIncomingEvent): string {
  return payload.meetingId
    ? 'Someone is waiting in the lobby. Join...'
    : `in ${payload.conversationName}`
}

export function ringUserIds(
  io: Server,
  userIds: string[],
  payload: CallIncomingEvent,
): Promise<number> {
  return (async () => {
    const targets = uniqueUserIds(userIds).filter((id) => mayUse(id, ['conversations']))
    const recipients = await createRingingRecipients(payload.huddleId, targets)
    const receiptByUserId = new Map(
      recipients.map((recipient) => [recipient.userId, recipient.ringingReceipt]),
    )
    const expiresAt = new Date(Date.now() + 45_000).toISOString()
    await Promise.all(
      targets.map(async (userId) => {
        const recipientPayload: CallIncomingEvent = {
          ...payload,
          direct: false,
          ringingReceipt: receiptByUserId.get(userId),
          expiresAt,
        }
        io.to(`user:${userId}`).emit('call:incoming', recipientPayload)
        await pushIncomingCall(userId, recipientPayload)
      }),
    )
    return targets.length
  })().catch((err) => {
    logger.warn({ err, huddleId: payload.huddleId }, 'ringUserIds failed')
    throw err
  })
}

export function ringConversationMembers(
  io: Server,
  conversation: ConversationLite,
  naming: ConversationNaming,
  payload: Omit<CallIncomingEvent, 'conversationName'>,
  excludeUserId: string,
): Promise<number> {
  return (async () => {
    const memberIds = await getConversationTeamMemberIds(conversation)
    const targets = memberIds.filter((id) => id !== excludeUserId && mayUse(id, ['conversations']))
    const recipients = await createRingingRecipients(payload.huddleId, targets)
    const receiptByUserId = new Map(
      recipients.map((recipient) => [recipient.userId, recipient.ringingReceipt]),
    )
    // createRingingRecipients skips members already RINGING/ANSWERING/JOINED (e.g. a redial
    // into a reused ACTIVE huddle). Ringing the full `targets` list here would send those
    // members a ghost call:incoming for a call they're already on.
    const ringTargets = targets.filter((userId) => receiptByUserId.has(userId))
    const expiresAt = new Date(Date.now() + 45_000).toISOString()
    await Promise.all(
      ringTargets.map(async (userId) => {
        const conversationName = await resolveHuddleConversationName(
          { id: conversation.id, type: conversation.type, ...naming },
          userId,
        )
        const ringingReceipt = receiptByUserId.get(userId)
        const recipientPayload: CallIncomingEvent = {
          ...payload,
          conversationName,
          direct: conversation.type === 'DIRECT',
          ringingReceipt,
          expiresAt,
        }
        io.to(`user:${userId}`).emit('call:incoming', recipientPayload)
        await pushIncomingCall(userId, recipientPayload)
      }),
    )
    return ringTargets.length
  })().catch((err) => {
    logger.warn({ err, huddleId: payload.huddleId }, 'ringConversationMembers failed')
    throw err
  })
}

async function pushIncomingCall(userId: string, payload: CallIncomingEvent): Promise<void> {
  await sendToUser(userId, {
    type: 'CALL_INCOMING',
    title: incomingCallTitle(payload),
    body: incomingCallBody(payload),
    tag: `incoming-call:${payload.huddleId}`,
    projectId: payload.projectId,
    conversationId: payload.conversationId,
    huddleId: payload.huddleId,
    callKind: payload.callKind,
    callerId: payload.startedBy.id,
    callerName: payload.startedBy.name,
    callerAvatarUrl: payload.startedBy.avatarUrl,
    ringingReceipt: payload.ringingReceipt,
    expiresAt: payload.expiresAt,
    direct: payload.direct,
    meetingId: payload.meetingId ?? undefined,
  }).catch((err) => logger.warn({ err, userId }, 'pushIncomingCall failed'))
}

export function cancelRing(io: Server, memberIds: string[], huddleId: string): void {
  const payload: CallIncomingCancelledEvent = { huddleId }
  for (const userId of memberIds) {
    io.to(`user:${userId}`).emit('call:incoming:cancelled', payload)
  }
}
