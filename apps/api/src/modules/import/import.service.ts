import { createHash } from 'node:crypto'
import { isBdEquivalent } from '@agencyos/types'
import { prisma } from '../../shared/lib/prisma'
import { Platform, MeetingPlatform, Prisma } from '@prisma/client'
import { USER_PUBLIC_SELECT } from '../../shared/lib/prisma-selects'

export type MessageInput = {
  agentReview?: import('@agencyos/types').AgentReviewInput
  senderName: string
  content: string
  sentAt: string | null
  confidence: string
  platform: string
  messageType?: string
  senderType?: string
  senderId?: string | null
  accountContactId?: string | null
  systemCardType?: string
  systemCardData?: Record<string, string | null>
  attachmentRefs?: string[]
  replyQuote?: string
  gig?: { title: string; isPromoted?: boolean } | null
  externalMessageId?: string
}

export type ParticipantMapping = { type: string; id: string | null }

export function platformToMeetingPlatform(platform: Platform): MeetingPlatform {
  switch (platform) {
    case 'TEAMS':
      return MeetingPlatform.TEAMS
    default:
      return MeetingPlatform.OTHER
  }
}

export function computeContentHash(
  senderName: string,
  content: string,
  sentAt: string | null,
  attachmentRefs?: string[],
): string {
  const normSender = senderName.toLowerCase().trim()
  const normContent = content.trim()
  let input = sentAt ? `${normSender}|${normContent}|${sentAt}` : `${normSender}|${normContent}`
  if (attachmentRefs?.length) input += `|${attachmentRefs.join(',')}`
  return createHash('sha256').update(input).digest('hex')
}

export function parseDurationMinutes(duration: string | null): number {
  if (!duration) return 30
  const match = duration.match(/(\d+)/)
  if (!match) return 30
  const num = parseInt(match[1], 10)
  if (/hours?|hrs?/i.test(duration)) return num * 60
  return num
}

export async function matchNames(names: string[]) {
  const users = await prisma.user.findMany({
    where: { deletedAt: null, status: 'ACTIVE' },
    select: USER_PUBLIC_SELECT,
  })

  const matches: Record<string, { userId: string; firstName: string; lastName: string } | null> = {}
  for (const name of names) {
    const lower = name.toLowerCase().trim()
    const match = users.find((u: { id: string; firstName: string; lastName: string }) => {
      const first = u.firstName.toLowerCase()
      const last = u.lastName.toLowerCase()
      const full = `${first} ${last}`
      return (
        lower === first ||
        lower === last ||
        lower === full ||
        full.includes(lower) ||
        lower.includes(full)
      )
    })
    matches[name] = match
      ? { userId: match.id, firstName: match.firstName, lastName: match.lastName }
      : null
  }
  return matches
}

export async function detectFromHandle(handle: string, platform: string) {
  const platformHandle = await prisma.platformHandle.findUnique({
    where: { platform_handle: { platform: platform as Platform, handle } },
    include: {
      accountContact: {
        include: { account: { select: { id: true, name: true } } },
      },
      user: { select: USER_PUBLIC_SELECT },
    },
  })

  if (!platformHandle?.accountContact) {
    return {
      isNew: true,
      handle,
      accountContact: null,
      account: null,
      conversation: null,
      participantMappings: null,
      proTier: platformHandle?.proTier || null,
    }
  }

  const accountContact = platformHandle.accountContact
  const account = accountContact.account

  const conversation = await prisma.conversation.findFirst({
    where: {
      accountId: account.id,
      platform: platform as Platform,
      accountHandle: handle,
      type: 'IMPORTED',
      deletedAt: null,
    },
    select: { id: true, _count: { select: { messages: true } } },
    orderBy: { updatedAt: 'desc' },
  })

  let participantMappings: Record<string, { type: string; id: string | null }> | null = null
  if (conversation) {
    const lastBatch = await prisma.importBatch.findFirst({
      where: { accountId: account.id, platform: platform as Platform },
      orderBy: { createdAt: 'desc' },
      select: { participantMappings: true, createdAt: true },
    })
    if (lastBatch) {
      participantMappings = lastBatch.participantMappings as Record<
        string,
        { type: string; id: string | null }
      >
    }
  }

  return {
    isNew: false,
    handle,
    accountContact: { id: accountContact.id, name: accountContact.name },
    account: { id: account.id, name: account.name },
    conversation: conversation
      ? { id: conversation.id, messageCount: conversation._count.messages }
      : null,
    participantMappings,
    proTier: platformHandle.proTier,
  }
}

export async function listBatches(params: {
  role: string
  userId: string
  page: number
  limit: number
  accountId?: string
  projectId?: string
}) {
  const { role, userId, page, limit, accountId, projectId } = params
  const skip = (page - 1) * limit
  const where: Prisma.ImportBatchWhereInput = {}
  if (isBdEquivalent(role) && role !== 'BD_MANAGER') where.importedById = userId
  if (accountId) where.accountId = accountId
  if (projectId) where.projectId = projectId

  const [batches, total] = await Promise.all([
    prisma.importBatch.findMany({
      where,
      include: {
        importedBy: { select: USER_PUBLIC_SELECT },
        account: { select: { id: true, name: true } },
        project: { select: { id: true, name: true } },
      },
      orderBy: { createdAt: 'desc' },
      skip,
      take: limit,
    }),
    prisma.importBatch.count({ where }),
  ])

  return { batches, total }
}

export async function getBatchById(id: string, role: string, userId: string) {
  const where: Prisma.ImportBatchWhereInput = { id }
  if (isBdEquivalent(role) && role !== 'BD_MANAGER') where.importedById = userId

  return prisma.importBatch.findFirst({
    where,
    include: {
      importedBy: { select: USER_PUBLIC_SELECT },
      account: { select: { id: true, name: true } },
      project: { select: { id: true, name: true } },
      messages: { orderBy: { sentAt: 'asc' }, take: 200 },
      _count: { select: { messages: true } },
    },
  })
}
