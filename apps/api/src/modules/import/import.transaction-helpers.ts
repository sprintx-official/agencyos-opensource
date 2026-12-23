import { Platform, SenderType, ConversationType, AccountStatus, Prisma } from '@prisma/client'
import type { MessageInput, ParticipantMapping } from './import.service'
import { createAgentReview } from './import.agent-review'
import { computeContentHash } from './import.service'

export async function createAccountIfNeeded(
  tx: Prisma.TransactionClient,
  body: Record<string, unknown>,
  userId: string,
): Promise<{ accountId: string | null; createdAccountId: string | null }> {
  const resolvedAccountId = body.accountId as string | null
  if (!body.newAccount || resolvedAccountId) {
    return { accountId: resolvedAccountId, createdAccountId: null }
  }
  const nc = body.newAccount as {
    name: string
    country: string
    email?: string
    contactName?: string
  }
  const newAccount = await tx.account.create({
    data: {
      name: nc.name,
      country: nc.country || null,
      email: nc.email || null,
      status: AccountStatus.INQUIRY,
      platforms: body.platform ? [body.platform as Platform] : [],
      createdById: userId,
    },
  })
  const contactName = nc.contactName || nc.name
  await tx.accountContact.create({
    data: { accountId: newAccount.id, name: contactName, email: nc.email || null, isPrimary: true },
  })
  return { accountId: newAccount.id, createdAccountId: newAccount.id }
}

export async function createProjectIfNeeded(
  tx: Prisma.TransactionClient,
  body: Record<string, unknown>,
  accountId: string | null,
  userId: string,
): Promise<{ projectId: string | null; createdProjectId: string | null }> {
  const resolvedProjectId = body.projectId as string | null
  if (!body.newProject || !accountId) {
    return { projectId: resolvedProjectId, createdProjectId: null }
  }
  const newProject = await tx.project.create({
    data: { name: (body.newProject as { name: string }).name, accountId, createdById: userId },
  })
  return { projectId: newProject.id, createdProjectId: newProject.id }
}

export async function findOrCreateSalesChannel(
  tx: Prisma.TransactionClient,
  body: Record<string, unknown>,
  accountId: string | null,
  userId: string,
  isPromoted: boolean,
): Promise<string | null> {
  const newGig = body.newGig as { title: string; platform?: string; url?: string } | undefined
  if (!newGig) return null
  const platform = (body.platform as Platform | undefined) || 'FIVERR'
  const existing = await tx.salesChannel.findFirst({
    where: {
      name: { equals: newGig.title, mode: 'insensitive' },
      platform,
      type: 'GIG',
      deletedAt: null,
    },
  })
  if (existing) {
    if (isPromoted && !existing.isPromoted) {
      await tx.salesChannel.update({ where: { id: existing.id }, data: { isPromoted: true } })
    }
    return existing.id
  }
  const created = await tx.salesChannel.create({
    data: {
      name: newGig.title,
      type: 'GIG',
      platform,
      url: newGig.url || null,
      isPromoted,
      accountId,
      createdById: userId,
      status: 'ACTIVE',
    },
  })
  return created.id
}

export async function verifyEntities(
  tx: Prisma.TransactionClient,
  accountId: string | null,
  projectId: string | null,
  deliverableId: string | null,
  createdAccountId: string | null,
  createdProjectId: string | null,
): Promise<void> {
  if (!createdAccountId) {
    const account = await tx.account.findFirst({ where: { id: accountId ?? undefined } })
    if (!account) throw new Error('NOT_FOUND:Account not found')
  }
  if (projectId && !createdProjectId) {
    const project = await tx.project.findFirst({ where: { id: projectId } })
    if (!project) throw new Error('NOT_FOUND:Project not found')
  }
  if (deliverableId) {
    const deliverable = await tx.deliverable.findFirst({ where: { id: deliverableId } })
    if (!deliverable) throw new Error('NOT_FOUND:Deliverable not found')
  }
}

export async function findOrCreateConversation(
  tx: Prisma.TransactionClient,
  accountId: string | null,
  projectId: string | null,
  platform: Platform,
  accountHandle: string | null,
  salesChannelId: string | null,
): Promise<{ conversation: { id: string }; wasExisting: boolean }> {
  const existingConversation = await tx.conversation.findFirst({
    where: {
      accountId: accountId ?? undefined,
      ...(accountHandle ? { accountHandle } : projectId ? { projectId } : { projectId: null }),
      platform,
      type: ConversationType.IMPORTED,
      deletedAt: null,
    },
  })
  if (existingConversation) {
    return { conversation: existingConversation, wasExisting: true }
  }
  const conversation = await tx.conversation.create({
    data: {
      type: ConversationType.IMPORTED,
      accountId: accountId as string,
      projectId: projectId || undefined,
      platform,
      accountHandle,
      salesChannelId: salesChannelId || undefined,
    } as Prisma.ConversationUncheckedCreateInput,
  })
  return { conversation, wasExisting: false }
}

type DedupCandidate = {
  senderName: string
  content: string
  sentAt: string | null
  attachmentRefs?: string[]
}

type ExistingMessageForDedup = {
  contentHash: string | null
  content: string
  sentAt: Date | null
}

export function classifyMessageDuplicates(
  messages: DedupCandidate[],
  existing: ExistingMessageForDedup[],
): { hashes: string[]; isDuplicate: boolean[] } {
  const hashes = messages.map((msg) =>
    computeContentHash(msg.senderName, msg.content, msg.sentAt, msg.attachmentRefs),
  )
  const existingHashes = new Set<string>()
  const existingContentKeys = new Set<string>()
  for (const e of existing) {
    if (e.contentHash) existingHashes.add(e.contentHash)
    existingContentKeys.add(`${e.content.trim().toLowerCase()}|${e.sentAt?.toISOString() ?? ''}`)
  }
  const isDuplicate = messages.map((msg, i) => {
    if (existingHashes.has(hashes[i])) return true
    const fallbackKey = `${(msg.content || '').trim().toLowerCase()}|${msg.sentAt ?? ''}`
    return existingContentKeys.has(fallbackKey)
  })
  return { hashes, isDuplicate }
}

export async function deduplicateMessages(
  tx: Prisma.TransactionClient,
  conversationId: string,
  messages: MessageInput[],
  hasExisting: boolean,
): Promise<{ newMessages: MessageInput[]; newHashes: string[]; newMessageIndices: number[] }> {
  const existing = hasExisting
    ? await tx.message.findMany({
        where: { conversationId },
        select: { contentHash: true, content: true, sentAt: true },
      })
    : []
  const { hashes, isDuplicate } = classifyMessageDuplicates(messages, existing)
  const newMessageIndices: number[] = []
  const newMessages = messages.filter((_, i) => {
    if (isDuplicate[i]) return false
    newMessageIndices.push(i)
    return true
  })
  const newHashes = newMessageIndices.map((i) => hashes[i])
  return { newMessages, newHashes, newMessageIndices }
}

export async function resolveTeamMemberIds(
  tx: Prisma.TransactionClient,
  participantMappings: Record<string, ParticipantMapping>,
  platform: Platform,
  _userId: string,
): Promise<Record<string, string>> {
  const teamMemberIds: Record<string, string> = {}
  for (const [senderName, mapping] of Object.entries(participantMappings)) {
    if (mapping.type === 'TEAM_MEMBER' && !mapping.id) {
      const nameParts = senderName.split(' ')
      const user = await tx.user.findFirst({
        where: {
          firstName: { equals: nameParts[0], mode: 'insensitive' },
          ...(nameParts.length > 1
            ? { lastName: { equals: nameParts.slice(1).join(' '), mode: 'insensitive' } }
            : {}),
          deletedAt: null,
        },
        select: { id: true },
      })
      if (user) {
        teamMemberIds[senderName] = user.id
      } else {
        const ph = await tx.platformHandle.findUnique({
          where: { platform_handle: { platform, handle: senderName } },
          select: { userId: true },
        })
        if (ph?.userId) teamMemberIds[senderName] = ph.userId
      }
    }
  }
  return teamMemberIds
}

export async function autoCreateContacts(
  tx: Prisma.TransactionClient,
  newMessages: MessageInput[],
  participantMappings: Record<string, ParticipantMapping>,
  accountId: string | null,
): Promise<Record<string, string>> {
  const unmappedNames = new Set<string>()
  for (const msg of newMessages) {
    const mapping = participantMappings[msg.senderName]
    if (
      !mapping ||
      (mapping.type !== 'TEAM_MEMBER' && mapping.type !== 'CLIENT_CONTACT') ||
      !mapping.id
    ) {
      unmappedNames.add(msg.senderName)
    }
  }
  const autoCreatedContacts: Record<string, string> = {}
  for (const name of unmappedNames) {
    const existing = await tx.accountContact.findFirst({
      where: { accountId: accountId ?? undefined, name, deletedAt: null },
    })
    if (existing) {
      autoCreatedContacts[name] = existing.id
    } else {
      const created = await tx.accountContact.create({
        data: {
          accountId: accountId as string,
          name,
          isPrimary: false,
        } as Prisma.AccountContactUncheckedCreateInput,
      })
      autoCreatedContacts[name] = created.id
    }
  }
  return autoCreatedContacts
}

export function buildMessageData(
  newMessages: MessageInput[],
  participantMappings: Record<string, ParticipantMapping>,
  teamMemberIds: Record<string, string>,
  autoCreatedContacts: Record<string, string>,
  conversation: { id: string },
  importBatch: { id: string },
  platform: Platform,
  accountId: string | null,
  projectId: string | null,
  deliverableId: string | null,
  newHashes: string[],
  reviewerId?: string,
) {
  return newMessages.map((msg, idx) => {
    const mapping = participantMappings[msg.senderName]
    let senderType: SenderType
    let senderId: string | undefined
    let accountContactId: string | undefined

    if (mapping && mapping.type === 'TEAM_MEMBER') {
      senderType = SenderType.TEAM_MEMBER
      senderId = mapping.id || teamMemberIds[msg.senderName] || undefined
    } else if (mapping && mapping.type === 'CLIENT_CONTACT') {
      senderType = SenderType.CLIENT_CONTACT
      accountContactId = mapping.id || autoCreatedContacts[msg.senderName]
    } else {
      senderType = SenderType.CLIENT_CONTACT
      accountContactId = autoCreatedContacts[msg.senderName]
    }

    const isSystemCard = !!msg.systemCardType
    const isFile =
      msg.messageType === 'FILE' || (!msg.content?.trim() && msg.attachmentRefs?.length)
    const resolvedMessageType = isSystemCard ? 'SYSTEM' : isFile ? 'FILE' : 'TEXT'

    return {
      conversationId: conversation.id,
      senderType,
      senderId,
      accountContactId,
      content: msg.content || (isFile ? msg.attachmentRefs?.join(', ') || '' : ''),
      externalSenderName: msg.senderName,
      contentHash: newHashes[idx],
      platform,
      messageType: resolvedMessageType as 'TEXT' | 'FILE' | 'SYSTEM',
      sentAt: msg.sentAt ? new Date(msg.sentAt) : new Date(),
      importedAt: new Date(),
      importBatchId: importBatch.id,
      deliverableId: deliverableId || undefined,
      projectId: projectId || undefined,
      accountId: accountId as string,
      metadata: {
        agentReview: createAgentReview(
          msg.content || (isFile ? msg.attachmentRefs?.join(', ') || '' : ''),
          reviewerId && msg.content ? msg.agentReview : undefined,
          reviewerId || '',
        ),
        ...(isSystemCard && { systemCardType: msg.systemCardType, ...msg.systemCardData }),
        ...(msg.attachmentRefs?.length && { attachmentRefs: msg.attachmentRefs }),
        ...(msg.replyQuote && { replyQuote: msg.replyQuote }),
        ...(msg.gig && { gig: msg.gig }),
        ...(msg.externalMessageId && { externalMessageId: msg.externalMessageId }),
      },
    }
  })
}
