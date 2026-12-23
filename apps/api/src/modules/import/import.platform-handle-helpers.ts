import { Platform, Prisma } from '@prisma/client'
import { logger } from '../../shared/lib/logger'
import type { ParticipantMapping } from './import.service'

export async function persistAccountHandle(
  tx: Prisma.TransactionClient,
  accountId: string | null,
  accountHandle: string | null,
  platform: Platform,
  proTier: string | null,
): Promise<void> {
  if (!accountId || !accountHandle) return

  const existing = await tx.platformHandle.findUnique({
    where: { platform_handle: { platform, handle: accountHandle } },
    select: { userId: true, accountContactId: true },
  })
  if (existing?.userId) return

  let contact = await tx.accountContact.findFirst({
    where: { accountId, isPrimary: true, deletedAt: null },
    select: { id: true },
  })
  if (!contact) {
    contact = await tx.accountContact.findFirst({
      where: { accountId, deletedAt: null },
      select: { id: true },
      orderBy: { createdAt: 'asc' },
    })
  }
  if (!contact) return

  try {
    await tx.platformHandle.upsert({
      where: { platform_handle: { platform, handle: accountHandle } },
      create: {
        platform,
        handle: accountHandle,
        accountContactId: contact.id,
        ...(proTier ? { proTier } : {}),
      },
      update: {
        accountContactId: contact.id,
        ...(proTier ? { proTier } : {}),
      },
    })
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') return
    logger.error({ err: e, accountHandle, platform }, 'Failed to persist account handle')
  }
}

export async function persistPlatformHandles(
  tx: Prisma.TransactionClient,
  participantMappings: Record<string, ParticipantMapping>,
  platform: Platform,
  teamMemberIds: Record<string, string>,
  autoCreatedContacts: Record<string, string>,
  proTier: string | null,
): Promise<void> {
  for (const [senderName, mapping] of Object.entries(participantMappings)) {
    const handle = senderName
    let resolvedId = mapping.id || null
    if (!resolvedId && mapping.type === 'TEAM_MEMBER')
      resolvedId = teamMemberIds[senderName] || null
    if (!resolvedId && mapping.type === 'CLIENT_CONTACT')
      resolvedId = autoCreatedContacts[senderName] || null
    if (!resolvedId) continue
    try {
      await tx.platformHandle.upsert({
        where: { platform_handle: { platform, handle } },
        create: {
          platform,
          handle,
          ...(mapping.type === 'TEAM_MEMBER'
            ? { userId: resolvedId }
            : { accountContactId: resolvedId }),
          ...(proTier ? { proTier } : {}),
        },
        update: { ...(proTier ? { proTier } : {}) },
      })
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') continue
      logger.error({ err: e, senderName, platform, handle }, 'Failed to persist platform handle')
    }
  }
}
