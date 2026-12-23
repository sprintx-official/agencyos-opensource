import { prisma } from './prisma'
import { logger } from './logger'
import { USER_PUBLIC_SELECT } from './prisma-selects'
import { getPresignedUrl } from './storage'
import { signAvatarUrl } from './avatar'
import { extractUrls } from './conversation-media-url-regex'
import { isExternalAttachment } from '../../modules/gif-search/gif-search.service'
import { isStickerAttachment } from '../../modules/sticker-search/sticker-search.service'
import type { MediaListResponse, MediaAttachmentItem, LinkItem, MediaSender } from '@agencyos/types'

interface MetadataFile {
  fileId: string
  fileName: string
  fileSize: number
  mimeType: string
}

const MESSAGE_SENDER_INCLUDE = {
  sender: { select: USER_PUBLIC_SELECT },
  accountContact: { select: { id: true, name: true } },
} as const

type MessageWithSender = {
  id: string
  content: string
  sentAt: Date
  externalSenderName: string | null
  metadata: unknown
  sender: { id: string; firstName: string; lastName: string; avatarUrl: string | null } | null
  accountContact: { id: string; name: string } | null
}

function isImageOrVideo(mimeType: string): boolean {
  return mimeType.startsWith('image/') || mimeType.startsWith('video/')
}

function senderFor(m: MessageWithSender): MediaSender {
  if (m.sender) {
    const fullName = `${m.sender.firstName} ${m.sender.lastName}`.trim()
    return { name: fullName || 'Unknown', avatarUrl: m.sender.avatarUrl }
  }
  if (m.accountContact) return { name: m.accountContact.name, avatarUrl: null }
  return { name: m.externalSenderName ?? 'Unknown', avatarUrl: null }
}

function metadataFiles(metadata: unknown): MetadataFile[] {
  if (!metadata || typeof metadata !== 'object') return []
  const m = metadata as { files?: unknown }
  if (!Array.isArray(m.files)) return []
  return m.files.filter(
    (f): f is MetadataFile =>
      typeof f === 'object' &&
      f !== null &&
      typeof (f as MetadataFile).fileId === 'string' &&
      typeof (f as MetadataFile).fileName === 'string' &&
      typeof (f as MetadataFile).fileSize === 'number' &&
      typeof (f as MetadataFile).mimeType === 'string',
  )
}

function snippet(content: string, max = 200): string {
  const collapsed = content.replace(/\s+/g, ' ').trim()
  return collapsed.length <= max ? collapsed : `${collapsed.slice(0, max)}…`
}

function buildCursorWhere(cursor?: string, cursorId?: string) {
  if (!cursor) return {}
  const cursorDate = new Date(cursor)
  return cursorId
    ? { OR: [{ sentAt: { lt: cursorDate } }, { sentAt: cursorDate, id: { lt: cursorId } }] }
    : { OR: [{ sentAt: { lt: cursorDate } }] }
}

async function signFilesAvatarsAndPreview(
  items: MediaAttachmentItem[],
  storageByFileId: Map<string, { storageKey: string; mimeType: string; storageUrl: string | null }>,
): Promise<MediaAttachmentItem[]> {
  const presignedByFileId = new Map<string, string>()
  await Promise.all(
    Array.from(storageByFileId.entries()).map(async ([fileId, info]) => {
      if (
        (isExternalAttachment(info.storageKey) || isStickerAttachment(info.storageKey)) &&
        info.storageUrl
      ) {
        presignedByFileId.set(fileId, info.storageUrl)
        return
      }
      try {
        const url = await getPresignedUrl(info.storageKey, info.mimeType)
        presignedByFileId.set(fileId, url)
      } catch (err) {
        logger.warn(
          { err, fileId, storageKey: info.storageKey },
          'media presign failed; client falls back to /files/:id/preview',
        )
      }
    }),
  )

  return Promise.all(
    items.map(async (item) => ({
      ...item,
      sender: { ...item.sender, avatarUrl: await signAvatarUrl(item.sender.avatarUrl) },
      attachment: {
        ...item.attachment,
        previewUrl: presignedByFileId.get(item.attachment.fileId) ?? null,
      },
    })),
  )
}

async function signLinkAvatars(items: LinkItem[]): Promise<LinkItem[]> {
  return Promise.all(
    items.map(async (item) => ({
      ...item,
      sender: { ...item.sender, avatarUrl: await signAvatarUrl(item.sender.avatarUrl) },
    })),
  )
}

async function listAttachmentItems(params: {
  conversationId: string
  attachmentFilter: 'media' | 'files'
  cursor?: string
  cursorId?: string
  limit: number
}): Promise<MediaListResponse> {
  const { conversationId, attachmentFilter, cursor, cursorId, limit } = params

  // Page over messages (one DB round-trip per page). One message can carry several
  // files, so we may yield more items than messages — but the pagination cursor
  // tracks message position, so resuming from the last message's (sentAt, id) is
  // the correct way to avoid skipping or duplicating messages across pages.
  const messages = (await prisma.message.findMany({
    where: {
      conversationId,
      messageType: 'FILE',
      deletedAt: null,
      ...buildCursorWhere(cursor, cursorId),
    },
    select: {
      id: true,
      content: true,
      sentAt: true,
      externalSenderName: true,
      metadata: true,
      ...MESSAGE_SENDER_INCLUDE,
    },
    orderBy: [{ sentAt: 'desc' }, { id: 'desc' }],
    take: limit + 1,
  })) as MessageWithSender[]

  const hasMore = messages.length > limit
  if (hasMore) messages.pop()

  const flatItems: MediaAttachmentItem[] = []
  const fileIds = new Set<string>()
  for (const msg of messages) {
    const sender = senderFor(msg)
    for (const file of metadataFiles(msg.metadata)) {
      const isMedia = isImageOrVideo(file.mimeType)
      if (attachmentFilter === 'media' && !isMedia) continue
      if (attachmentFilter === 'files' && isMedia) continue
      fileIds.add(file.fileId)
      flatItems.push({
        type: 'attachment',
        messageId: msg.id,
        sentAt: msg.sentAt.toISOString(),
        sender,
        attachment: {
          fileId: file.fileId,
          fileName: file.fileName,
          fileSize: file.fileSize,
          mimeType: file.mimeType,
          previewUrl: null,
        },
      })
    }
  }

  const attachments: {
    id: string
    storageKey: string
    mimeType: string
    storageUrl: string | null
  }[] = fileIds.size
    ? await prisma.attachment.findMany({
        where: { id: { in: Array.from(fileIds) }, deletedAt: null },
        select: { id: true, storageKey: true, mimeType: true, storageUrl: true },
      })
    : []
  const storageByFileId = new Map<
    string,
    { storageKey: string; mimeType: string; storageUrl: string | null }
  >(
    attachments.map((a) => [
      a.id,
      { storageKey: a.storageKey, mimeType: a.mimeType, storageUrl: a.storageUrl },
    ]),
  )

  const signed = await signFilesAvatarsAndPreview(flatItems, storageByFileId)

  const lastMsg = messages[messages.length - 1]
  return {
    data: signed,
    hasMore,
    nextCursor:
      hasMore && lastMsg ? { sentAt: lastMsg.sentAt.toISOString(), id: lastMsg.id } : undefined,
  }
}

async function listLinkItems(params: {
  conversationId: string
  cursor?: string
  cursorId?: string
  limit: number
}): Promise<MediaListResponse> {
  const { conversationId, cursor, cursorId, limit } = params

  // Narrow with a cheap substring filter ("http") then re-extract URLs in JS.
  // Avoids raw SQL while still letting Postgres skip text-only messages.
  const messages = (await prisma.message.findMany({
    where: {
      conversationId,
      deletedAt: null,
      content: { contains: 'http', mode: 'insensitive' },
      ...buildCursorWhere(cursor, cursorId),
    },
    select: {
      id: true,
      content: true,
      sentAt: true,
      externalSenderName: true,
      metadata: true,
      ...MESSAGE_SENDER_INCLUDE,
    },
    orderBy: [{ sentAt: 'desc' }, { id: 'desc' }],
    take: limit + 1,
  })) as MessageWithSender[]

  const hasMore = messages.length > limit
  if (hasMore) messages.pop()

  const flatItems: LinkItem[] = []
  for (const msg of messages) {
    const urls = extractUrls(msg.content)
    if (urls.length === 0) continue
    const sender = senderFor(msg)
    const contentSnippet = snippet(msg.content)
    for (const url of urls) {
      flatItems.push({
        type: 'link',
        messageId: msg.id,
        sentAt: msg.sentAt.toISOString(),
        sender,
        url,
        contentSnippet,
      })
    }
  }

  const signed = await signLinkAvatars(flatItems)

  const lastMsg = messages[messages.length - 1]
  return {
    data: signed,
    hasMore,
    nextCursor:
      hasMore && lastMsg ? { sentAt: lastMsg.sentAt.toISOString(), id: lastMsg.id } : undefined,
  }
}

export async function listConversationMedia(params: {
  conversationId: string
  type: 'media' | 'files' | 'links'
  cursor?: string
  cursorId?: string
  limit: number
}): Promise<MediaListResponse> {
  if (params.type === 'links') {
    return listLinkItems({
      conversationId: params.conversationId,
      cursor: params.cursor,
      cursorId: params.cursorId,
      limit: params.limit,
    })
  }
  return listAttachmentItems({
    conversationId: params.conversationId,
    attachmentFilter: params.type,
    cursor: params.cursor,
    cursorId: params.cursorId,
    limit: params.limit,
  })
}
