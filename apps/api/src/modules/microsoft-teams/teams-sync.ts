import { randomUUID } from 'node:crypto'
import type { Prisma, TeamsChat } from '@prisma/client'
import { prisma } from '../../shared/lib/prisma'
import { logger } from '../../shared/lib/logger'
import { graphPageUrl, teamsText, TeamsError } from './teams-policy'
import { teamsGraph, type GraphPage, type GraphTeamsMessage } from './teams-graph'

async function readPage(chatId: string, resource: string, cursor?: string) {
  const sources = (await prisma.teamsChatSource.findMany({
    where: { chatId, connection: { user: { deletedAt: null, status: 'ACTIVE' } } },
    select: { connectionId: true },
    orderBy: { connectionId: 'asc' },
  })) as { connectionId: string }[]
  for (const source of sources) {
    try {
      return await teamsGraph<GraphPage<GraphTeamsMessage>>(source.connectionId, resource, cursor)
    } catch (error) {
      if (!(error instanceof TeamsError) || ![401, 403, 404].includes(error.status)) throw error
    }
  }
  throw new TeamsError(
    'No connected employee can access this chat; reconnect or add another participant',
    403,
  )
}
export async function syncTeamsChat(chatId: string) {
  const leaseId = randomUUID()
  const claimed = await prisma.teamsChat.updateMany({
    where: { id: chatId, OR: [{ leaseUntil: null }, { leaseUntil: { lt: new Date() } }] },
    data: { lastAttemptAt: new Date(), leaseId, leaseUntil: new Date(Date.now() + 240000) },
  })
  if (!claimed.count) return
  try {
    const chat = (await prisma.teamsChat.findUnique({ where: { id: chatId } })) as TeamsChat | null
    if (!chat) return
    const resource = `/chats/${encodeURIComponent(chat.externalId)}/messages`
    const scanStartedAt = chat.scanStartedAt ?? new Date()
    const params = new URLSearchParams({ $top: '50', $orderby: 'lastModifiedDateTime desc' })
    if (chat.watermark)
      params.set(
        '$filter',
        `lastModifiedDateTime gt ${new Date(chat.watermark.getTime() - 60000).toISOString()}`,
      )
    let cursor = chat.nextLink ?? undefined
    for (let page = 0; page < 4; page++) {
      const result = await readPage(chatId, `${resource}?${params}`, cursor)
      const nextLink = result['@odata.nextLink']
        ? graphPageUrl(result['@odata.nextLink'], resource)
        : null
      await prisma.$transaction(
        async (tx: Prisma.TransactionClient) => {
          const fenced = await tx.teamsChat.updateMany({
            where: { id: chatId, leaseId, leaseUntil: { gt: new Date() } },
            data: {
              leaseUntil: new Date(Date.now() + 240000),
              nextLink,
              scanStartedAt: nextLink ? scanStartedAt : null,
              ...(nextLink ? {} : { watermark: scanStartedAt, historyComplete: true }),
              lastSyncedAt: new Date(),
              error: null,
            },
          })
          if (!fenced.count) throw new TeamsError('Chat sync lease expired', 409)
          for (const message of result.value) {
            const sentAt = new Date(message.createdDateTime)
            if (!message.id || !Number.isFinite(sentAt.getTime()))
              throw new TeamsError('Microsoft returned an invalid message', 502)
            const deleted = !!message.deletedDateTime
            const raw = message.body?.content ?? ''
            const body = deleted
              ? ''
              : message.body?.contentType.toLowerCase() === 'html'
                ? teamsText(raw)
                : raw.slice(0, 200000)
            const data = {
              author: (
                message.from?.user?.displayName ||
                message.from?.application?.displayName ||
                'Unknown sender'
              ).slice(0, 500),
              body,
              sentAt,
              deleted,
              hasAttachments: !!message.attachments?.length,
            }
            await tx.teamsMessage.upsert({
              where: { chatId_externalId: { chatId, externalId: message.id } },
              create: { chatId, externalId: message.id, ...data },
              update: data,
            })
          }
        },
        { maxWait: 10000, timeout: 60000 },
      )
      cursor = nextLink ?? undefined
      if (!cursor) break
    }
  } catch (error) {
    await prisma.teamsChat.updateMany({
      where: { id: chatId, leaseId },
      data: {
        error:
          error instanceof TeamsError
            ? error.message
            : 'Chat sync failed; it will retry automatically',
      },
    })
    logger.warn({ chatId }, 'Teams chat sync failed')
  } finally {
    await prisma.teamsChat.updateMany({
      where: { id: chatId, leaseId },
      data: { leaseId: null, leaseUntil: null },
    })
  }
}
export async function syncTeamsChats() {
  await prisma.teamsOAuthState.deleteMany({ where: { expiresAt: { lt: new Date() } } })
  const chats = (await prisma.teamsChat.findMany({
    where: {
      sources: { some: { connection: { user: { deletedAt: null, status: 'ACTIVE' } } } },
      OR: [
        { projectId: null, account: { deletedAt: null } },
        { project: { deletedAt: null, account: { deletedAt: null } } },
      ],
    },
    select: { id: true },
    orderBy: { lastAttemptAt: { sort: 'asc', nulls: 'first' } },
    take: 100,
  })) as { id: string }[]
  for (const chat of chats) await syncTeamsChat(chat.id)
}
