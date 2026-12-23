import type { ConversationType } from '@prisma/client'
import { defineTool, makeError, makeOk, z } from '../mcp.tool-wrapper'
import { prisma } from '../../../shared/lib/prisma'
import { listConversations } from '../../import/import.conversations-list-service'
import { hasFullOwnerReadAccess } from '../lib/owner-read-access'
import { agencyOsEntityUrl } from '../lib/app-url'

const PREVIEW_CHARS = 300
const MAX_MEMBERS = 20

const TYPE_FILTERS: Record<string, ConversationType[] | undefined> = {
  all: undefined,
  dm: ['DIRECT'],
  channel: ['CHANNEL'],
  project: ['PROJECT_CHAT'],
  client: ['IMPORTED'],
}

const inputSchema = z.object({
  filter: z.enum(['all', 'unread']).default('all'),
  type: z.enum(['all', 'dm', 'channel', 'project', 'client']).default('all'),
  search: z.string().trim().min(1).max(100).optional(),
  page: z.number().int().min(1).default(1),
  limit: z.number().int().min(1).max(50).default(25),
})

type Input = z.infer<typeof inputSchema>

interface InboxItem {
  id: string
  type: string
  title: string | null
  accountName: string | null
  projectName: string | null
  platform: string | null
  unreadCount: number
  isPinned: boolean
  lastMessage: { senderName: string; fromMe: boolean; preview: string; sentAt: string } | null
  members: { userId: string; name: string }[]
  memberCount: number
  appUrl: string
}

type Output = {
  items: InboxItem[]
  totalCount: number
  hasMore: boolean
  nextPage: number | null
}

interface ListedMember {
  userId: string
  user: { firstName: string; lastName: string }
}

interface ListedRow {
  id: string
  type: string
  title: string | null
  isPinned: boolean
  unreadCount: number
  platform?: string | null
  account?: { name: string } | null
  project?: { name: string } | null
  members: ListedMember[]
  lastMessage: { id: string; content: string | null; sentAt: Date | string } | null
}

interface SenderRow {
  id: string
  senderId: string | null
  senderType: string
  externalSenderName: string | null
  sender: { firstName: string; lastName: string } | null
  accountContact: { name: string | null } | null
}

function fullName(user: { firstName: string; lastName: string }): string {
  return `${user.firstName} ${user.lastName}`.trim()
}

function senderName(row: SenderRow | undefined): string {
  if (row?.senderType === 'TEAM_MEMBER' && row.sender) return fullName(row.sender)
  if (row?.senderType === 'CLIENT_CONTACT' && row.accountContact?.name) {
    return row.accountContact.name
  }
  return row?.externalSenderName ?? 'External'
}

function toItem(row: ListedRow, callerId: string, senders: Map<string, SenderRow>): InboxItem {
  const showMembers = row.type === 'DIRECT' || row.type === 'CHANNEL'
  const other = row.members.find((member) => member.userId !== callerId)
  return {
    id: row.id,
    type: row.type,
    title:
      row.type === 'DIRECT' && other
        ? fullName(other.user)
        : (row.title ?? row.account?.name ?? null),
    accountName: row.account?.name ?? null,
    projectName: row.project?.name ?? null,
    platform: row.platform ?? null,
    unreadCount: row.unreadCount,
    isPinned: row.isPinned,
    lastMessage: row.lastMessage
      ? {
          senderName: senderName(senders.get(row.lastMessage.id)),
          fromMe: senders.get(row.lastMessage.id)?.senderId === callerId,
          preview: (row.lastMessage.content ?? '').slice(0, PREVIEW_CHARS),
          sentAt: new Date(row.lastMessage.sentAt).toISOString(),
        }
      : null,
    members: showMembers
      ? row.members
          .slice(0, MAX_MEMBERS)
          .map((member) => ({ userId: member.userId, name: fullName(member.user) }))
      : [],
    memberCount: row.members.length,
    appUrl: agencyOsEntityUrl({ type: 'conversation', id: row.id }),
  }
}

export const getInboxTool = defineTool<Input, Output>({
  name: 'get_inbox',
  description:
    "Your chat inbox, like the AgencyOS chat sidebar: DMs, team channels you belong to, project chats and imported client chats, most recently active first, each with unreadCount, accountName/projectName/platform for client and project chats, the last message (sender, fromMe when you sent it, and a 300-character preview) and an appUrl. Use filter 'unread' to catch up; type narrows to dm, channel, project or client; search matches conversation, project, account or DM-partner names. 'unread' covers conversations you are a member of or have opened, matching the app, so a chat you never opened can show a high unreadCount under 'all' yet be absent from 'unread'. Reading never marks anything read. Personal owner connections only.",
  inputSchema,
  annotations: { readOnlyHint: true },
  handler: async (input, ctx) => {
    if (!hasFullOwnerReadAccess(ctx)) {
      return makeError(
        'access_denied',
        'Chat inbox is only available on personal owner connections',
      )
    }
    const { data, total } = await listConversations({
      userId: ctx.userId,
      role: ctx.role,
      page: input.page,
      limit: input.limit,
      filter: input.filter === 'unread' ? 'unread' : undefined,
      search: input.search,
      types: TYPE_FILTERS[input.type],
    })
    const rows = data as unknown as ListedRow[]
    const lastIds = rows.flatMap((row) => (row.lastMessage ? [row.lastMessage.id] : []))
    const senderRows: SenderRow[] = lastIds.length
      ? await prisma.message.findMany({
          where: { id: { in: lastIds } },
          select: {
            id: true,
            senderId: true,
            senderType: true,
            externalSenderName: true,
            sender: { select: { firstName: true, lastName: true } },
            accountContact: { select: { name: true } },
          },
        })
      : []
    const senders = new Map(senderRows.map((row) => [row.id, row]))
    const hasMore = input.page * input.limit < total
    return makeOk({
      items: rows.map((row) => toItem(row, ctx.userId, senders)),
      totalCount: total,
      hasMore,
      nextPage: hasMore ? input.page + 1 : null,
    })
  },
})
