import { Prisma } from '@prisma/client'
import { prisma } from '../../shared/lib/prisma'
import { getIO } from '../../shared/socket'
import {
  createMessageInTx,
  emitMessageWithRefs,
  signMessageWithSeq,
} from '../../shared/socket/conversation-message-create'
import { room } from '../../shared/socket/conversation-message-shared'
import { GHAZI_USER_ID } from './ghazi.constants'

const FINANCIAL_FILE_RE =
  /invoice|receipt|\bcontract\b|\bnda\b|agreement|quotation|\bquote\b|statement|billing|payment/i

const MAX_ATTACHMENTS = 5

interface GhaziProjectMessageInput {
  conversationId: string
  text: string
  triggerMessageId?: string
  attachmentIds?: string[]
  factCheckOf?: string
}

interface GhaziFileRef {
  fileId: string
  fileName: string
  fileSize: number
  mimeType: string
}

export async function postGhaziProjectMessage(
  input: GhaziProjectMessageInput,
): Promise<{ message: Record<string, unknown> } | null> {
  const conversation = await prisma.conversation.findUnique({
    where: { id: input.conversationId },
    select: { id: true, type: true, projectId: true, accountId: true, deletedAt: true },
  })
  if (!conversation || conversation.deletedAt || conversation.type !== 'PROJECT_CHAT') return null

  const files = await cloneAttachments(
    input.attachmentIds ?? [],
    conversation.projectId,
    conversation.accountId,
  )
  const metadata: Record<string, unknown> = { ai: true }
  if (input.triggerMessageId) metadata.triggerMessageId = input.triggerMessageId
  if (files.length) metadata.files = files
  if (input.factCheckOf) metadata.factCheckOf = input.factCheckOf

  const created = await createMessageInTx(prisma, {
    conversationId: conversation.id,
    senderType: 'TEAM_MEMBER',
    senderId: GHAZI_USER_ID,
    content: input.text.trim(),
    platform: 'INTERNAL',
    messageType: files.length ? 'FILE' : 'TEXT',
    metadata: metadata as Prisma.InputJsonValue,
    projectId: conversation.projectId,
    accountId: conversation.accountId,
  })

  if (files.length) {
    await prisma.attachment.updateMany({
      where: { id: { in: files.map(({ fileId }) => fileId) } },
      data: { messageId: created.message.id },
    })
  }

  const signed = await signMessageWithSeq(created.message)
  const io = getIO()
  const roomName = room(conversation.id)
  await emitMessageWithRefs(io, roomName, [], 'chat:message', (references) => ({
    ...signed,
    references,
  }))
  io.to(roomName).emit('ghazi:typing', { conversationId: conversation.id, on: false })

  return { message: signed }
}

async function cloneAttachments(
  attachmentIds: string[],
  projectId: string | null,
  accountId: string | null,
): Promise<GhaziFileRef[]> {
  const ids = [...new Set(attachmentIds)].slice(0, MAX_ATTACHMENTS)
  const scopeFilters: Prisma.AttachmentWhereInput[] = []
  if (projectId) scopeFilters.push({ projectId })
  if (accountId) scopeFilters.push({ accountId })
  if (!ids.length || !scopeFilters.length) return []

  const sources = await prisma.attachment.findMany({
    where: { id: { in: ids }, deletedAt: null, OR: scopeFilters },
    select: {
      id: true,
      fileName: true,
      fileSize: true,
      mimeType: true,
      storageKey: true,
      storageUrl: true,
      fileType: true,
    },
  })
  const byId = new Map<string, (typeof sources)[number]>(
    sources.map((source: (typeof sources)[number]) => [source.id, source]),
  )

  const files: GhaziFileRef[] = []
  for (const id of ids) {
    const source = byId.get(id)
    if (!source || FINANCIAL_FILE_RE.test(source.fileName)) continue
    const clone = await prisma.attachment.create({
      data: {
        fileName: source.fileName,
        fileSize: source.fileSize,
        mimeType: source.mimeType,
        storageKey: source.storageKey,
        storageUrl: source.storageUrl,
        fileType: source.fileType,
        uploadedById: GHAZI_USER_ID,
        projectId,
        accountId,
        parentAttachmentId: id,
      },
      select: { id: true },
    })
    files.push({
      fileId: clone.id,
      fileName: source.fileName,
      fileSize: source.fileSize,
      mimeType: source.mimeType,
    })
  }
  return files
}
