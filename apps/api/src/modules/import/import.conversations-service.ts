import { mayUse } from '../../shared/access/access-state'
import { prisma } from '../../shared/lib/prisma'
import { isBdEquivalent } from '@agencyos/types'
import { Prisma, ConversationType, MessageType, Platform, SenderType } from '@prisma/client'
import { signAllAvatars } from '../../shared/lib/avatar'
import { bumpUpdatedSeq } from '../chat-sync/seq'
import { projectAttachmentFileSize } from '../uploads/uploads.file-size'
import { conversationVisibilityWhere } from '../../shared/lib/conversation-visibility'

export { listConversations } from './import.conversations-list-service'

export const messageDetailInclude = {
  sender: { select: { id: true, firstName: true, lastName: true, avatarUrl: true } },
  accountContact: { select: { id: true, name: true, email: true } },
  attachments: {
    where: { deletedAt: null },
    select: {
      id: true,
      fileName: true,
      fileSize: true,
      exactFileSize: true,
      mimeType: true,
      storageUrl: true,
      fileType: true,
    },
  },
} satisfies Prisma.MessageInclude

/** Accounts and Import Chat show client conversations; team chat belongs to Conversations. */
export const readsImportedOnly = (userId: string) => !mayUse(userId, ['conversations'])

const importedOnlyWhere = (userId: string): Prisma.ConversationWhereInput =>
  readsImportedOnly(userId) ? { AND: [{ type: 'IMPORTED' }] } : {}

export async function getConversationWithAuth(
  conversationId: string,
  role: string,
  userId: string,
) {
  return prisma.conversation.findFirst({
    where: {
      id: conversationId,
      deletedAt: null,
      ...conversationVisibilityWhere(userId, role),
      ...importedOnlyWhere(userId),
    },
  })
}

export async function getConversationMessages(params: {
  conversationId: string
  cursor?: string
  cursorId?: string
  direction: string
  limit: number
}) {
  const { conversationId, cursor, cursorId, direction, limit } = params
  const where: Prisma.MessageWhereInput = { conversationId, deletedAt: null }
  if (cursor) {
    const cursorDate = new Date(cursor)
    const op = direction === 'older' ? 'lt' : 'gt'
    where.OR = cursorId
      ? [{ sentAt: { [op]: cursorDate } }, { sentAt: cursorDate, id: { [op]: cursorId } }]
      : [{ sentAt: { [op]: cursorDate } }]
  }

  const messages = await prisma.message.findMany({
    where,
    include: messageDetailInclude,
    orderBy: [
      { sentAt: direction === 'older' ? 'desc' : 'asc' },
      { id: direction === 'older' ? 'desc' : 'asc' },
    ],
    take: limit + 1,
  })

  const hasMore = messages.length > limit
  if (hasMore) messages.pop()
  if (direction === 'older') messages.reverse()

  return {
    messages: await signAllAvatars(projectMessageAttachmentSizes(messages)),
    hasMore,
  }
}

export async function getPinnedMessages(conversationId: string) {
  const messages = await prisma.message.findMany({
    where: { conversationId, isPinned: true, deletedAt: null },
    include: messageDetailInclude,
    orderBy: [{ pinnedAt: 'desc' }, { id: 'desc' }],
  })
  return signAllAvatars(projectMessageAttachmentSizes(messages))
}

function projectMessageAttachmentSizes<
  T extends { attachments: Array<{ fileSize: number; exactFileSize?: string | null }> },
>(messages: T[]) {
  return messages.map((message) => ({
    ...message,
    attachments: message.attachments.map(projectAttachmentFileSize),
  }))
}

export async function getImportSource(conversationId: string) {
  const conversation = await prisma.conversation.findFirst({
    where: { id: conversationId, deletedAt: null },
    select: { accountHandle: true },
  })

  const message = await prisma.message.findFirst({
    where: { conversationId, importBatchId: { not: null } },
    select: { importBatchId: true },
    orderBy: { importedAt: 'desc' },
  })
  if (!message?.importBatchId) return null

  const batch = await prisma.importBatch.findUnique({
    where: { id: message.importBatchId },
    select: { id: true, platform: true, rawContent: true, accountId: true, projectId: true },
  })
  if (!batch) return null

  const convMessages = await prisma.message.findMany({
    where: { conversationId, importBatchId: batch.id },
    select: { id: true, content: true, sentAt: true },
    orderBy: { sentAt: 'asc' },
  })

  return {
    importBatchId: batch.id,
    platform: batch.platform,
    rawContent: batch.rawContent,
    accountId: batch.accountId,
    projectId: batch.projectId,
    accountHandle: conversation?.accountHandle ?? null,
    messages: convMessages,
  }
}

export async function findImportedMessage(messageId: string) {
  return prisma.message.findFirst({
    where: { id: messageId, deletedAt: null },
    include: { conversation: { select: { type: true } } },
  })
}

export async function softDeleteMessage(messageId: string, conversationId: string) {
  await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
    await tx.message.update({ where: { id: messageId }, data: { deletedAt: new Date() } })
    await bumpUpdatedSeq(tx, conversationId, messageId)
  })
  await prisma.conversation.update({
    where: { id: conversationId },
    data: { updatedAt: new Date() },
  })
}

export async function findConversationForDelete(id: string, role: string, userId: string) {
  const where: Prisma.ConversationWhereInput = { id }
  if (isBdEquivalent(role) && role !== 'BD_MANAGER') {
    where.account = { OR: [{ createdById: userId }, { assignments: { some: { userId } } }] }
  }
  return prisma.conversation.findFirst({ where, select: { type: true, deletedAt: true } })
}

export async function softDeleteConversation(id: string) {
  return prisma.conversation.update({ where: { id }, data: { deletedAt: new Date() } })
}

export async function addMessageToConversation(
  conversationId: string,
  data: {
    content?: string
    messageType: 'TEXT' | 'FILE' | 'SYSTEM'
    senderType: 'TEAM_MEMBER' | 'CLIENT_CONTACT'
    senderId?: string
    accountContactId?: string
    externalSenderName?: string
    sentAt: Date
    metadata?: Record<string, unknown>
  },
  conversation: { accountId: string; projectId?: string | null; platform: string },
) {
  const created = await prisma.message.create({
    data: {
      conversationId,
      senderType: data.senderType as SenderType,
      senderId: data.senderId,
      accountContactId: data.accountContactId,
      externalSenderName: data.externalSenderName || null,
      content: data.content?.trim() || '',
      platform: (conversation.platform as Platform) || 'OTHER',
      messageType: data.messageType as MessageType,
      sentAt: data.sentAt,
      accountId: conversation.accountId,
      projectId: conversation.projectId || undefined,
      metadata: data.metadata || undefined,
    },
    include: messageDetailInclude,
  })
  await prisma.conversation.update({
    where: { id: conversationId },
    data: { updatedAt: new Date() },
  })
  return signAllAvatars(created)
}

export async function updateSalesChannel(conversationId: string, salesChannelId: string | null) {
  return prisma.conversation.update({
    where: { id: conversationId },
    data: { salesChannelId: salesChannelId || null },
    include: {
      salesChannel: {
        select: { id: true, name: true, platform: true, url: true, imageUrl: true, type: true },
      },
    },
  })
}

export async function findSalesChannel(salesChannelId: string) {
  return prisma.salesChannel.findFirst({ where: { id: salesChannelId, deletedAt: null } })
}

async function updateConversationMeta(
  conversationId: string,
  data: Prisma.ConversationUpdateInput,
) {
  return prisma.conversation.update({
    where: { id: conversationId },
    data,
    include: {
      account: { select: { id: true, name: true } },
      project: { select: { id: true, name: true } },
      salesChannel: {
        select: { id: true, name: true, platform: true, url: true, imageUrl: true, type: true },
      },
    },
  })
}

async function findProject(projectId: string) {
  return prisma.project.findUnique({ where: { id: projectId } })
}

const VALID_PLATFORMS = [
  'WHATSAPP',
  'SLACK',
  'EMAIL',
  'UPWORK',
  'FIVERR',
  'TEAMS',
  'TELEGRAM',
  'PROJECT_CHAT',
  'INTERNAL',
  'LINKEDIN',
  'WEBSITE',
  'DIRECT',
  'OTHER',
]

type PatchConversationResult =
  | { error: 'NOT_FOUND' }
  | { error: 'INVALID_PLATFORM' }
  | { error: 'PROJECT_NOT_FOUND' }
  | { error: 'NO_FIELDS' }
  | { data: Awaited<ReturnType<typeof updateConversationMeta>> }

export async function patchConversation(
  conversationId: string,
  input: { title?: string | null; platform?: string; projectId?: string | null },
): Promise<PatchConversationResult> {
  const conversation = await prisma.conversation.findFirst({
    where: { id: conversationId, type: ConversationType.IMPORTED, deletedAt: null },
  })
  if (!conversation) return { error: 'NOT_FOUND' }

  const data: Prisma.ConversationUpdateInput = {}
  if (input.title !== undefined) data.title = input.title
  if (input.platform !== undefined) {
    if (!VALID_PLATFORMS.includes(input.platform)) return { error: 'INVALID_PLATFORM' }
    data.platform = input.platform as Platform
  }
  if (input.projectId !== undefined) {
    if (input.projectId === null) {
      data.project = { disconnect: true }
    } else {
      const project = await findProject(input.projectId)
      if (!project) return { error: 'PROJECT_NOT_FOUND' }
      data.project = { connect: { id: input.projectId } }
    }
  }
  if (Object.keys(data).length === 0) return { error: 'NO_FIELDS' }
  return { data: await updateConversationMeta(conversationId, data) }
}

export function findImportedConversation(conversationId: string) {
  return prisma.conversation.findFirst({
    where: { id: conversationId, type: ConversationType.IMPORTED, deletedAt: null },
  })
}
