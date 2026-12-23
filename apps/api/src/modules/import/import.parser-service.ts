import { prisma } from '../../shared/lib/prisma'
import { logger } from '../../shared/lib/logger'
import { mapWithConcurrency } from '../../shared/lib/concurrency'
import { parseChatWithLLM, ExistingCredentialHint } from '../../shared/lib/llm-parser'
import { parseFiverrWithLLM } from '../../shared/lib/llm-parser-fiverr'
import { parseWhatsAppExport } from './import.whatsapp-parser'
import { computeContentHash } from './import.service'
import { classifyMessageDuplicates } from './import.transaction-helpers'
import { Platform, SenderType } from '@prisma/client'
import type { ParseResult, ParsedMessage } from '@agencyos/types'
import { detectCommercialMessages } from './import.commercial-detection'

export async function parseImport(params: {
  platform: string
  rawContent: string
  conversationId?: string
  accountId?: string
  detectCommercial?: boolean
}): Promise<ParseResult> {
  const { platform, rawContent, conversationId, accountId } = params

  let existingCredentials: ExistingCredentialHint[] = []
  if (accountId) {
    const creds = await prisma.projectCredential.findMany({
      where: { accountId, deletedAt: null },
      select: { label: true, type: true },
    })
    existingCredentials = (creds as { label: string; type: string }[]).map((c) => ({
      label: c.label,
      type: c.type,
    }))
  }

  let result: ParseResult
  const upperPlatform = platform.toUpperCase()

  if (upperPlatform === 'FIVERR') {
    result = await parseFiverrWithLLM(rawContent)
  } else if (upperPlatform === 'WHATSAPP') {
    result = parseWhatsAppExport(rawContent)
    if (params.detectCommercial !== false) await detectCommercialMessages(result.messages)
  } else {
    result = await parseChatWithLLM(rawContent, platform, existingCredentials)
  }

  if (conversationId) {
    const existing = await prisma.message.findMany({
      where: { conversationId },
      select: { contentHash: true, content: true, sentAt: true },
    })
    const { isDuplicate } = classifyMessageDuplicates(result.messages, existing)
    let duplicateCount = 0
    for (let i = 0; i < result.messages.length; i++) {
      ;(result.messages[i] as ParsedMessage & { _duplicate?: boolean })._duplicate = isDuplicate[i]
      if (isDuplicate[i]) duplicateCount++
    }
    result.stats.newCount = result.stats.count - duplicateCount
    result.stats.duplicateCount = duplicateCount
  }

  return result
}

export async function getReparsePlatform(conversationId: string): Promise<string | null> {
  const conversation = await prisma.conversation.findFirst({
    where: { id: conversationId, deletedAt: null },
    select: { id: true },
  })
  if (!conversation) return null

  const batchMessage = await prisma.message.findFirst({
    where: { conversationId, importBatchId: { not: null } },
    select: { importBatchId: true },
    orderBy: { importedAt: 'desc' },
  })
  if (!batchMessage?.importBatchId) return null

  const batch = await prisma.importBatch.findUnique({
    where: { id: batchMessage.importBatchId },
    select: { platform: true },
  })
  return batch?.platform ?? null
}

export async function reparseConversation(conversationId: string) {
  const conversation = await prisma.conversation.findFirst({
    where: { id: conversationId, deletedAt: null },
    select: { id: true, accountId: true, platform: true, accountHandle: true },
  })
  if (!conversation) return null

  const batchMessage = await prisma.message.findFirst({
    where: { conversationId, importBatchId: { not: null } },
    select: { importBatchId: true },
    orderBy: { importedAt: 'desc' },
  })
  if (!batchMessage?.importBatchId) return { error: 'NO_BATCH' }

  const batch = await prisma.importBatch.findUnique({
    where: { id: batchMessage.importBatchId },
    select: { id: true, rawContent: true, platform: true, participantMappings: true },
  })
  if (!batch?.rawContent) return { error: 'NO_RAW_CONTENT' }

  let result: ParseResult
  let accountHandle: string | null = null
  let proTier: string | null = null

  if (batch.platform.toUpperCase() === 'FIVERR') {
    const fiverrResult = await parseFiverrWithLLM(batch.rawContent)
    result = fiverrResult
    accountHandle = fiverrResult.fiverrMetadata.accountHandle
    proTier = fiverrResult.fiverrMetadata.proTier
  } else if (batch.platform.toUpperCase() === 'WHATSAPP') {
    result = parseWhatsAppExport(batch.rawContent)
  } else {
    result = await parseChatWithLLM(batch.rawContent, batch.platform)
  }

  const isPromoted = result.detectedGig ? true : false

  const senderTypeMap = new Map<string, SenderType>()
  for (const msg of result.messages) {
    if (msg.senderType === 'TEAM_MEMBER') {
      senderTypeMap.set(msg.senderName, SenderType.TEAM_MEMBER)
    } else if (!senderTypeMap.has(msg.senderName)) {
      senderTypeMap.set(msg.senderName, SenderType.CLIENT_CONTACT)
    }
  }

  const existingMessages = await prisma.message.findMany({
    where: { conversationId, deletedAt: null },
    select: {
      id: true,
      senderType: true,
      externalSenderName: true,
      content: true,
      sentAt: true,
      contentHash: true,
    },
  })

  const updateResults = await mapWithConcurrency(
    existingMessages,
    16,
    async (dbMsg: (typeof existingMessages)[number]) => {
      const dbContentNorm = dbMsg.content.trim().toLowerCase()
      const matchedParsed = result.messages.find((pm) => {
        if (dbMsg.contentHash) {
          const hash = computeContentHash(pm.senderName, pm.content, pm.sentAt, pm.attachmentRefs)
          if (dbMsg.contentHash === hash) return true
        }
        const pmContentNorm = (pm.content || '').trim().toLowerCase()
        if (dbMsg.sentAt && pm.sentAt) {
          const dbKey = `${dbContentNorm}|${dbMsg.sentAt.toISOString()}`
          const pmKey = `${pmContentNorm}|${pm.sentAt}`
          if (dbKey === pmKey) return true
        }
        return dbContentNorm === pmContentNorm
      })
      if (!matchedParsed) return false
      const correctType = senderTypeMap.get(matchedParsed.senderName)
      if (correctType && dbMsg.senderType !== correctType) {
        await prisma.message.update({ where: { id: dbMsg.id }, data: { senderType: correctType } })
        return true
      }
      return false
    },
  )
  const updatedCount = updateResults.filter(Boolean).length

  if (accountHandle && !conversation.accountHandle) {
    await prisma.conversation.update({ where: { id: conversationId }, data: { accountHandle } })
  }

  if (accountHandle) {
    const existing = await prisma.platformHandle.findUnique({
      where: {
        platform_handle: { platform: conversation.platform as Platform, handle: accountHandle },
      },
      select: { userId: true },
    })
    if (!existing?.userId) {
      const primaryContact = await prisma.accountContact.findFirst({
        where: { accountId: conversation.accountId, isPrimary: true },
      })
      if (primaryContact) {
        try {
          await prisma.platformHandle.upsert({
            where: {
              platform_handle: {
                platform: conversation.platform as Platform,
                handle: accountHandle,
              },
            },
            create: {
              platform: conversation.platform as Platform,
              handle: accountHandle,
              accountContactId: primaryContact.id,
              ...(proTier ? { proTier } : {}),
            },
            update: { accountContactId: primaryContact.id, ...(proTier ? { proTier } : {}) },
          })
        } catch (err) {
          logger.warn(err, 'platformHandle upsert failed for primary contact during reparse')
        }
      }
    }
  }

  const teamMemberNames = [...senderTypeMap.entries()]
    .filter(([, type]) => type === SenderType.TEAM_MEMBER)
    .map(([name]) => name)
  await mapWithConcurrency(teamMemberNames, 8, async (name) => {
    const nameParts = name.split(' ')
    const user = await prisma.user.findFirst({
      where: {
        firstName: { equals: nameParts[0], mode: 'insensitive' },
        ...(nameParts.length > 1
          ? { lastName: { equals: nameParts.slice(1).join(' '), mode: 'insensitive' } }
          : {}),
        deletedAt: null,
      },
    })
    if (!user) return
    const handle = result.messages.find((m) => m.senderName === name)?.senderName || name
    try {
      await prisma.platformHandle.upsert({
        where: { platform_handle: { platform: conversation.platform as Platform, handle } },
        create: { platform: conversation.platform as Platform, handle, userId: user.id },
        update: {},
      })
    } catch (err) {
      logger.warn(err, 'platformHandle upsert failed for team member during reparse')
    }
  })

  return {
    conversationId,
    accountHandle,
    proTier,
    isPromoted,
    messagesUpdated: updatedCount,
    totalMessages: existingMessages.length,
    senderTypes: Object.fromEntries(senderTypeMap),
  }
}
