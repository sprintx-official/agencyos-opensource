import type { Prisma } from '@prisma/client'
import type { TeamsChat, TeamsDestination } from '@agencyos/types'
import { prisma } from '../../shared/lib/prisma'
import { teamsConfig } from './teams-config'
import { teamsGraph, type GraphPage, type GraphTeamsChat } from './teams-graph'
import {
  accountScope,
  projectScope,
  destinationScope,
  requireStaff,
  safeTeamsUrl,
  TeamsError,
  type TeamsUser,
} from './teams-policy'

export async function teamsStatus(user: TeamsUser) {
  requireStaff(user)
  const connection = await prisma.teamsConnection.findUnique({
    where: { userId: user.userId },
    select: { displayName: true, error: true },
  })
  return { configured: !!teamsConfig(), connected: !!connection, ...connection }
}
export async function disconnectTeams(user: TeamsUser) {
  requireStaff(user)
  await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`teams-authorization:${user.userId}`}, 0))`
    await tx.teamsOAuthState.deleteMany({ where: { userId: user.userId } })
    await tx.teamsConnection.deleteMany({ where: { userId: user.userId } })
  })
}
async function employeeConnection(user: TeamsUser) {
  requireStaff(user)
  const connection = await prisma.teamsConnection.findUnique({
    where: { userId: user.userId },
    select: { id: true, microsoftUserId: true },
  })
  if (!connection) throw new TeamsError('Connect your Microsoft account in Settings first', 409)
  return { id: connection.id as string, microsoftUserId: connection.microsoftUserId as string }
}
function chatTitle(chat: GraphTeamsChat, microsoftUserId: string) {
  const topic = chat.topic?.trim()
  if (chat.chatType === 'group' && topic) return topic.slice(0, 1000)
  const names = (chat.members ?? [])
    .filter((member) => member.userId?.toLowerCase() !== microsoftUserId.toLowerCase())
    .map((member) => member.displayName?.trim())
    .filter((name): name is string => !!name)
  if (chat.chatType === 'group') {
    return (
      names.length
        ? names.slice(0, 3).join(', ') + (names.length > 3 ? '…' : '')
        : 'Unnamed group chat'
    ).slice(0, 1000)
  }
  return (names.join(' & ') || 'One-to-one Teams chat').slice(0, 1000)
}
export async function discoverTeamsChats(user: TeamsUser, cursor?: string) {
  const connection = await employeeConnection(user)
  const page = await teamsGraph<GraphPage<GraphTeamsChat>>(
    connection.id,
    "/me/chats?$top=50&$filter=chatType eq 'group' or chatType eq 'oneOnOne'&$expand=members",
    cursor,
  )
  return {
    items: page.value
      .filter((chat) => chat.chatType === 'group' || chat.chatType === 'oneOnOne')
      .map((chat) => ({
        id: chat.id,
        title: chatTitle(chat, connection.microsoftUserId),
        chatType: chat.chatType,
        webUrl: safeTeamsUrl(chat.webUrl),
      })),
    cursor: page['@odata.nextLink'] ?? null,
  }
}
async function requireTeamsDestination(user: TeamsUser, destination: TeamsDestination) {
  destinationScope(user, destination)
  const found = destination.projectId
    ? await prisma.project.findFirst({
        where: {
          id: destination.projectId,
          deletedAt: null,
          account: { deletedAt: null },
          ...projectScope(user),
        },
        select: { id: true },
      })
    : await prisma.account.findFirst({
        where: { id: destination.accountId, deletedAt: null, ...accountScope(user) },
        select: { id: true },
      })
  if (!found) throw new TeamsError('Account or project not found', 404)
}
export async function linkTeamsChat(user: TeamsUser, input: TeamsDestination & { chatId: string }) {
  await requireTeamsDestination(user, input)
  const connection = await employeeConnection(user)
  const sourceId = connection.id
  const chat = await teamsGraph<GraphTeamsChat>(
    sourceId,
    `/chats/${encodeURIComponent(input.chatId)}?$expand=members`,
  )
  if (!['group', 'oneOnOne'].includes(chat.chatType) || chat.id !== input.chatId)
    throw new TeamsError('Only Teams group and one-to-one chats can be linked')
  return prisma.$transaction(async (tx: Prisma.TransactionClient) => {
    const row = await tx.teamsChat.upsert({
      where: { externalId: chat.id },
      update: {},
      create: {
        externalId: chat.id,
        title: chatTitle(chat, connection.microsoftUserId),
        webUrl: safeTeamsUrl(chat.webUrl),
        accountId: input.accountId ?? null,
        projectId: input.projectId ?? null,
      },
    })
    if (row.accountId !== (input.accountId ?? null) || row.projectId !== (input.projectId ?? null))
      throw new TeamsError('This chat is already linked to another account or project', 409)
    await tx.teamsChatSource.upsert({
      where: { chatId_connectionId: { chatId: row.id, connectionId: sourceId } },
      create: { chatId: row.id, connectionId: sourceId },
      update: {},
    })
    return { id: row.id }
  }) as Promise<{ id: string }>
}
function visibleTeamsScope(user: TeamsUser): Prisma.TeamsChatWhereInput {
  requireStaff(user)
  return {
    OR: [
      { projectId: null, account: { deletedAt: null, ...accountScope(user) } },
      { project: { deletedAt: null, account: { deletedAt: null }, ...projectScope(user) } },
    ],
  }
}
export async function requireTeamsChat(user: TeamsUser, id: string) {
  const row = await prisma.teamsChat.findFirst({
    where: { AND: [{ id }, visibleTeamsScope(user)] },
  })
  if (!row) throw new TeamsError('Teams chat not found', 404)
  return row
}
export async function listTeamsChats(
  user: TeamsUser,
  destination: TeamsDestination,
): Promise<TeamsChat[]> {
  await requireTeamsDestination(user, destination)
  const rows = (await prisma.teamsChat.findMany({
    where: destinationScope(user, destination),
    include: {
      sources: { where: { connection: { userId: user.userId } }, select: { connectionId: true } },
      account: { select: { id: true, name: true } },
      project: {
        select: {
          id: true,
          name: true,
          status: true,
          account: { select: { id: true, name: true } },
        },
      },
      messages: {
        orderBy: [{ sentAt: 'desc' }, { id: 'desc' }],
        take: 1,
        select: { id: true, author: true, body: true, sentAt: true, deleted: true },
      },
      _count: { select: { messages: true, sources: true } },
    },
    orderBy: [{ lastSyncedAt: 'desc' }, { id: 'asc' }],
  })) as Array<
    Prisma.TeamsChatGetPayload<{
      include: {
        sources: true
        account: true
        project: { include: { account: true } }
        messages: true
        _count: { select: { messages: true; sources: true } }
      }
    }>
  >
  return rows.map((row) => ({
    id: row.id,
    title: row.title,
    webUrl: safeTeamsUrl(row.webUrl),
    accountId: row.project?.account.id ?? row.accountId,
    account: row.project?.account ?? row.account,
    project: row.project
      ? { id: row.project.id, name: row.project.name, status: row.project.status }
      : null,
    lastMessage: row.messages[0]
      ? {
          id: row.messages[0].id,
          author: row.messages[0].author,
          body: row.messages[0].deleted
            ? 'Message deleted in Teams'
            : row.messages[0].body.slice(0, 300),
          sentAt: row.messages[0].sentAt.toISOString(),
        }
      : null,
    projectId: row.projectId,
    lastSyncedAt: row.lastSyncedAt?.toISOString() ?? null,
    historyComplete: row.historyComplete,
    error: row.error,
    messageCount: row._count.messages,
    sourceCount: row._count.sources,
    connectedByMe: row.sources.length > 0,
  }))
}
export async function getTeamsMessages(user: TeamsUser, id: string, page: number) {
  await requireTeamsChat(user, id)
  const where = { chatId: id, chat: visibleTeamsScope(user) }
  const [rows, total] = (await Promise.all([
    prisma.teamsMessage.findMany({
      where,
      orderBy: [{ sentAt: 'desc' }, { id: 'desc' }],
      skip: (page - 1) * 50,
      take: 50,
    }),
    prisma.teamsMessage.count({ where }),
  ])) as [Prisma.TeamsMessageGetPayload<object>[], number]
  return {
    items: rows.reverse().map((row) => ({
      id: row.id,
      author: row.author,
      body: row.body,
      sentAt: row.sentAt.toISOString(),
      deleted: row.deleted,
      hasAttachments: row.hasAttachments,
    })),
    page,
    totalPages: Math.max(1, Math.ceil(total / 50)),
  }
}
export async function removeTeamsSource(user: TeamsUser, id: string) {
  await requireTeamsChat(user, id)
  await prisma.teamsChatSource.deleteMany({
    where: { chatId: id, connection: { userId: user.userId } },
  })
}
export async function unlinkTeamsChat(user: TeamsUser, id: string) {
  if (user.role !== 'OWNER') throw new TeamsError('Only owners can remove a shared chat', 403)
  await requireTeamsChat(user, id)
  await prisma.teamsChat.delete({ where: { id } })
}
