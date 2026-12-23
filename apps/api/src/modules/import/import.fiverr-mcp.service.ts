import { ConversationType } from '@prisma/client'
import { prisma } from '../../shared/lib/prisma'
import { logger } from '../../shared/lib/logger'
import { storeImportedMessageAttachment } from '../uploads/import-attachment-store.service'
import { commitImport } from './import.transaction-service'
import { classifyMessageDuplicates } from './import.transaction-helpers'
import type { ParticipantMapping } from './import.service'
import { downloadFiverrFile, RemoteFileError } from './import.remote-file'
import {
  buildFiverrMessageDrafts,
  externalIdOf,
  sameFiverrUser,
  type FiverrImportMessage,
  type FiverrMessageDraft,
} from './import.fiverr-messages'

export type FiverrConversationImport = {
  clientUsername: string
  clientName?: string
  accountId?: string
  messages: FiverrImportMessage[]
}

export type FiverrConversationImportResult = {
  accountId: string
  conversationId: string | null
  createdAccount: boolean
  importedCount: number
  skippedDuplicateCount: number
  filesSaved: number
  filesFailed: { fileName: string; reason: string }[]
  filesUnavailable: string[]
}

export class FiverrImportError extends Error {
  constructor(
    public code: 'not_found' | 'invalid_input',
    message: string,
  ) {
    super(message)
  }
}

export async function importFiverrConversation(
  input: FiverrConversationImport,
  userId: string,
  fetchImpl: typeof fetch = fetch,
): Promise<FiverrConversationImportResult> {
  const clientUsername = input.clientUsername.trim()
  const known = await findKnownClient(clientUsername, input.accountId)
  const conversationId = known.accountId
    ? await findFiverrConversationId(known.accountId, clientUsername)
    : null

  const drafts = buildFiverrMessageDrafts(input.messages)
  const { fresh, hashes } = await dropAlreadyImported(drafts, conversationId)
  if (!fresh.length) {
    if (!known.accountId) throw new FiverrImportError('invalid_input', 'No messages to import')
    return {
      accountId: known.accountId,
      conversationId,
      createdAccount: false,
      importedCount: 0,
      skippedDuplicateCount: drafts.length,
      filesSaved: 0,
      filesFailed: [],
      filesUnavailable: [],
    }
  }

  const participantMappings = await mapParticipants(fresh, clientUsername, known, userId)
  const committed = await commitImport(
    {
      platform: 'FIVERR',
      ...(known.accountId
        ? { accountId: known.accountId }
        : {
            newAccount: {
              name: input.clientName?.trim() || clientUsername,
              country: '',
              contactName: clientUsername,
            },
          }),
      deliverableId: null,
      accountHandle: clientUsername,
      rawContent: JSON.stringify({
        source: 'fiverr-mcp',
        clientUsername,
        messages: input.messages,
      }),
      messages: fresh.map((d) => d.input),
      participantMappings,
    },
    userId,
  )

  const files = await saveFiles(fresh, hashes, committed, userId, fetchImpl)
  return {
    accountId: committed.accountId as string,
    conversationId: committed.conversationId,
    createdAccount: !!committed.createdAccountId,
    importedCount: committed.messageCount,
    skippedDuplicateCount: drafts.length - committed.messageCount,
    filesSaved: files.saved,
    filesFailed: files.failed,
    filesUnavailable: fresh.flatMap((d) =>
      (d.input.attachmentRefs ?? []).slice(d.downloadable.length),
    ),
  }
}

async function findKnownClient(clientUsername: string, accountId: string | undefined) {
  const handle = await prisma.platformHandle.findUnique({
    where: { platform_handle: { platform: 'FIVERR', handle: clientUsername } },
    select: { accountContact: { select: { id: true, accountId: true, deletedAt: true } } },
  })
  const handleContact = handle?.accountContact?.deletedAt ? null : (handle?.accountContact ?? null)

  if (accountId) {
    const account = await prisma.account.findFirst({
      where: { id: accountId, deletedAt: null },
      select: { id: true },
    })
    if (!account) throw new FiverrImportError('not_found', 'Account not found')
    const contactId = handleContact?.accountId === accountId ? handleContact.id : null
    return { accountId, contactId }
  }
  if (handleContact) return { accountId: handleContact.accountId, contactId: handleContact.id }

  const conversation = await prisma.conversation.findFirst({
    where: {
      platform: 'FIVERR',
      type: ConversationType.IMPORTED,
      accountHandle: { equals: clientUsername, mode: 'insensitive' },
      deletedAt: null,
      accountId: { not: null },
    },
    orderBy: { updatedAt: 'desc' },
    select: { accountId: true },
  })
  return { accountId: conversation?.accountId ?? null, contactId: null }
}

async function findFiverrConversationId(accountId: string, clientUsername: string) {
  const conversation = await prisma.conversation.findFirst({
    where: {
      accountId,
      accountHandle: clientUsername,
      platform: 'FIVERR',
      type: ConversationType.IMPORTED,
      deletedAt: null,
    },
    select: { id: true },
  })
  return conversation?.id ?? null
}

async function dropAlreadyImported(drafts: FiverrMessageDraft[], conversationId: string | null) {
  const existing = conversationId
    ? await prisma.message.findMany({
        where: { conversationId },
        select: { contentHash: true, content: true, sentAt: true, metadata: true },
      })
    : []
  const seenIds = new Set(
    existing.map((m: { metadata: unknown }) => externalIdOf(m.metadata)).filter(Boolean),
  )
  const { hashes, isDuplicate } = classifyMessageDuplicates(
    drafts.map((d) => d.input),
    existing,
  )
  const fresh: FiverrMessageDraft[] = []
  const freshHashes: string[] = []
  drafts.forEach((draft, i) => {
    if (isDuplicate[i] || seenIds.has(draft.input.externalMessageId ?? '')) return
    fresh.push(draft)
    freshHashes.push(hashes[i])
  })
  return { fresh, hashes: freshHashes }
}

async function mapParticipants(
  drafts: FiverrMessageDraft[],
  clientUsername: string,
  known: { contactId: string | null },
  userId: string,
): Promise<Record<string, ParticipantMapping>> {
  const mappings: Record<string, ParticipantMapping> = {}
  for (const { input } of drafts) {
    const name = input.senderName
    if (mappings[name]) continue
    if (sameFiverrUser(name, clientUsername)) {
      mappings[name] = { type: 'CLIENT_CONTACT', id: known.contactId }
      continue
    }
    const handle = await prisma.platformHandle.findUnique({
      where: { platform_handle: { platform: 'FIVERR', handle: name } },
      select: { userId: true },
    })
    mappings[name] = { type: 'TEAM_MEMBER', id: handle?.userId ?? userId }
  }
  return mappings
}

async function saveFiles(
  drafts: FiverrMessageDraft[],
  hashes: string[],
  committed: { conversationId: string; accountId: string | null; projectId: string | null },
  userId: string,
  fetchImpl: typeof fetch,
) {
  const failed: { fileName: string; reason: string }[] = []
  let saved = 0
  if (!drafts.some((d) => d.downloadable.length)) return { saved, failed }

  const created = await prisma.message.findMany({
    where: { conversationId: committed.conversationId, contentHash: { in: hashes } },
    select: { id: true, contentHash: true },
  })
  const idByHash = new Map<string | null, string>(
    created.map((m: { id: string; contentHash: string | null }) => [m.contentHash, m.id]),
  )

  for (const [i, draft] of drafts.entries()) {
    const messageId = idByHash.get(hashes[i])
    for (const file of draft.downloadable) {
      if (!messageId) {
        failed.push({ fileName: file.name, reason: 'Message was not saved' })
        continue
      }
      try {
        const { buffer, mimeType } = await downloadFiverrFile(file.url as string, fetchImpl)
        await storeImportedMessageAttachment({
          messageId,
          userId,
          buffer,
          fileName: file.name,
          mimeType: file.mimeType || mimeType || 'application/octet-stream',
          accountId: committed.accountId,
          projectId: committed.projectId,
        })
        saved++
      } catch (err) {
        const reason = err instanceof RemoteFileError ? err.message : 'Could not save the file'
        if (!(err instanceof RemoteFileError)) {
          logger.error({ err, messageId, fileName: file.name }, 'fiverr import: file save failed')
        }
        failed.push({ fileName: file.name, reason })
      }
    }
  }
  return { saved, failed }
}
