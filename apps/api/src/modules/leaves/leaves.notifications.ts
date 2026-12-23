import type { NotificationType } from '@prisma/client'
import type { LeaveRequestDTO } from '@agencyos/types'
import { prisma } from '../../shared/lib/prisma'
import { logger } from '../../shared/lib/logger'
import { sendEmail } from '../../shared/lib/email'
import { getIO } from '../../shared/socket'
import { dispatch } from '../notifications/notification-dispatcher'
import { buildLeaveEmail, type LeaveEmailKind } from './leaves.email-template'

interface Recipient {
  id: string
  email: string
  firstName: string
  lastName: string
  role: string
}

const RECIPIENT_SELECT = {
  id: true,
  email: true,
  firstName: true,
  lastName: true,
  role: true,
} as const

export async function resolveApprovers(request: {
  userId: string
  managerUserId: string | null
}): Promise<Recipient[]> {
  if (request.managerUserId) {
    const manager = await prisma.user.findFirst({
      where: { id: request.managerUserId, status: 'ACTIVE', deletedAt: null },
      select: RECIPIENT_SELECT,
    })
    if (manager) return [manager]
  }

  return prisma.user.findMany({
    where: { role: { in: ['HR', 'OWNER'] }, status: 'ACTIVE', deletedAt: null },
    select: RECIPIENT_SELECT,
  })
}

async function resolveRequester(userId: string): Promise<Recipient[]> {
  const user = await prisma.user.findFirst({
    where: { id: userId, deletedAt: null },
    select: RECIPIENT_SELECT,
  })
  return user ? [user] : []
}

interface NotifyArgs {
  request: LeaveRequestDTO
  recipients: Recipient[]
  type: NotificationType
  emailKind: LeaveEmailKind
  title: string
  body: string
  dedup: boolean
}

async function notify(args: NotifyArgs): Promise<void> {
  const { request, recipients, type, emailKind } = args
  if (recipients.length === 0) {
    logger.warn({ requestId: request.id, type }, 'leave notification: no recipients')
    return
  }

  await Promise.all([sendPush(args), sendEmails(request, recipients, emailKind)])
}

async function sendPush(args: NotifyArgs): Promise<void> {
  const { request, recipients, type, title, body, dedup } = args
  try {
    await dispatch(getIO(), {
      recipientIds: recipients.map((r) => r.id),
      type,
      persist: true,
      ...(dedup ? { dedup: { entityType: 'LEAVE_REQUEST' as const, entityId: request.id } } : {}),
      payload: {
        title,
        body,
        tag: `leave:${request.id}`,
        projectId: null,
      },
    })
  } catch (err) {
    logger.error({ err, requestId: request.id, type }, 'leave notification: push failed')
  }
}

async function sendEmails(
  request: LeaveRequestDTO,
  recipients: Recipient[],
  kind: LeaveEmailKind,
): Promise<void> {
  await Promise.all(
    recipients.map(async (recipient) => {
      try {
        const { subject, html } = buildLeaveEmail(kind, request, recipient)
        await sendEmail({ to: recipient.email, subject, html })
      } catch (err) {
        logger.error(
          { err, requestId: request.id, recipientId: recipient.id, kind },
          'leave notification: email failed',
        )
      }
    }),
  )
}

export async function notifyLeaveRequested(request: LeaveRequestDTO): Promise<void> {
  await notify({
    request,
    recipients: await resolveApprovers(request),
    type: 'LEAVE_REQUESTED',
    emailKind: 'REQUESTED',
    title: 'Leave request needs your approval',
    body: `${request.userName} requested ${describeDuration(request)}`,
    dedup: true,
  })
}

// Reuses LEAVE_REQUESTED: NotificationType is a DB enum that would need a migration to extend.
export async function notifyLeaveManagerApproved(request: LeaveRequestDTO): Promise<void> {
  const recipients = await prisma.user.findMany({
    where: { role: { in: ['HR', 'OWNER'] }, status: 'ACTIVE', deletedAt: null },
    select: RECIPIENT_SELECT,
  })
  await notify({
    request,
    recipients,
    type: 'LEAVE_REQUESTED',
    emailKind: 'REQUESTED',
    title: 'Leave needs your approval',
    body: `${request.userName}'s manager approved — your final sign-off is needed`,
    dedup: false,
  })
}

export async function notifyLeaveApproved(request: LeaveRequestDTO): Promise<void> {
  await notify({
    request,
    recipients: await resolveRequester(request.userId),
    type: 'LEAVE_APPROVED',
    emailKind: 'APPROVED',
    title: 'Leave approved',
    body: `Your leave for ${describeDates(request)} was approved`,
    dedup: false,
  })
}

export async function notifyLeaveRejected(request: LeaveRequestDTO): Promise<void> {
  await notify({
    request,
    recipients: await resolveRequester(request.userId),
    type: 'LEAVE_REJECTED',
    emailKind: 'REJECTED',
    title: 'Leave rejected',
    body: `Your leave for ${describeDates(request)} was rejected`,
    dedup: false,
  })
}

export async function notifyLeaveRevoked(request: LeaveRequestDTO): Promise<void> {
  await notify({
    request,
    recipients: await resolveRequester(request.userId),
    type: 'LEAVE_REVOKED',
    emailKind: 'REVOKED',
    title: 'Leave approval revoked',
    body: `Your approved leave for ${describeDates(request)} is pending again`,
    dedup: false,
  })
}

// reuses LEAVE_REVOKED; NotificationType is a DB enum
export async function notifyLeaveCancelled(request: LeaveRequestDTO): Promise<void> {
  await notify({
    request,
    recipients: await resolveRequester(request.userId),
    type: 'LEAVE_REVOKED',
    emailKind: 'CANCELLED',
    title: 'Leave cancelled',
    body: `Your leave for ${describeDates(request)} was cancelled`,
    dedup: false,
  })
}

function describeDates(request: LeaveRequestDTO): string {
  if (request.startDate === request.endDate) return request.startDate
  return `${request.startDate} – ${request.endDate}`
}

function describeDuration(request: LeaveRequestDTO): string {
  if (request.kind === 'SHORT') {
    const window =
      request.shortStart && request.shortEnd ? ` (${request.shortStart}–${request.shortEnd})` : ''
    return `a short leave on ${request.startDate}${window}`
  }
  if (request.kind === 'HALF_DAY') {
    const half = request.half === 'FIRST' ? 'first half' : 'second half'
    return `a half day (${half}) on ${request.startDate}`
  }
  const days = request.totalDays === 1 ? '1 day' : `${request.totalDays} days`
  return `${days} of leave, ${describeDates(request)}`
}
