import type { Prisma } from '@prisma/client'
import { prisma } from '../../shared/lib/prisma'
import { shouldAutoAdvanceFromInquiry } from './accounts.helpers'
import type { TouchKind } from '@agencyos/types'

function buildTouchDescription(kind: TouchKind, note?: string | null) {
  const base =
    kind === 'EMAIL'
      ? 'Email sent'
      : kind === 'CALL'
        ? 'Call made'
        : kind === 'LINKEDIN_MSG'
          ? 'LinkedIn message sent'
          : kind === 'MEETING'
            ? 'Meeting held'
            : 'Note added'
  return note ? `${base}: ${note.slice(0, 140)}` : base
}

export async function logTouch(params: {
  accountId: string
  userId: string
  kind: TouchKind
  note?: string | null
  at?: Date
}) {
  const { accountId, userId, kind, note, at } = params
  const touchedAt = at ?? new Date()

  const existing = await prisma.account.findUnique({
    where: { id: accountId },
    select: { status: true, name: true, lastContactDate: true },
  })
  if (!existing) return null

  const advance = shouldAutoAdvanceFromInquiry(existing.status, kind)
  const advancesLastContact = !existing.lastContactDate || touchedAt > existing.lastContactDate

  const updated = await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
    const account = await tx.account.update({
      where: { id: accountId },
      data: {
        ...(advancesLastContact ? { lastContactDate: touchedAt } : {}),
        ...(advance ? { status: 'CONTACTED' } : {}),
      },
    })
    await tx.activityLog.create({
      data: {
        userId,
        action: 'CONTACTED',
        entityType: 'CLIENT',
        entityId: accountId,
        description: buildTouchDescription(kind, note),
        metadata: { touchKind: kind, note: note ?? null },
      },
    })
    if (advance) {
      await tx.activityLog.create({
        data: {
          userId,
          action: 'UPDATED',
          entityType: 'CLIENT',
          entityId: accountId,
          description: `Auto-advanced status INQUIRY → CONTACTED after ${kind.toLowerCase()} touch`,
          metadata: { from: 'INQUIRY', to: 'CONTACTED', autoAdvance: true },
        },
      })
    }
    return account
  })

  return { account: updated, autoAdvanced: advance }
}
