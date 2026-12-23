import { defineTool, makeError, makeOk, z } from '../mcp.tool-wrapper'
import { prisma } from '../../../shared/lib/prisma'
import { bdWhereClause } from '../../accounts/accounts.service'
import { canAccessChannelOrProjectChat } from '../../../shared/access/channel-project-chat-access'
import { checkConversationAccess } from '../../../shared/lib/conversation-access'
import { decodeCursor, keysetWhere, paginateRows } from '../lib/pagination'
import { presignAttachmentUrl } from '../lib/attachment-presign'
import { agentMessageContent } from '../../import/import.agent-review'
import { hasFullOwnerReadAccess } from '../lib/owner-read-access'
import { isProjectMember, isProjectWorkspace } from '../lib/project-workspace-access'

const inputSchema = z.object({
  conversationId: z.string().uuid(),
  cursor: z.string().optional(),
  limit: z.number().int().min(1).max(200).default(50),
  before: z.string().datetime().optional(),
  threadParentId: z.string().uuid().optional(),
})

type Input = z.infer<typeof inputSchema>

interface Sender {
  id?: string
  name: string
  isClient: boolean
  platformHandle?: string
}

interface Attachment {
  id: string
  fileName: string
  fileType: string
  sizeBytes: number
  url: string | null
}

interface MessageItem {
  id: string
  sentAt: string
  direction: 'inbound' | 'outbound' | 'internal'
  sender: Sender
  body: string
  fromMe: boolean
  attachments: Attachment[]
  parentMessageId: string | null
  threadReplyCount: number
}

type Output = {
  items: MessageItem[]
  totalCount: number
  hasMore: boolean
  nextCursor: string | null
}

export const getMessagesTool = defineTool<Input, Output>({
  name: 'get_messages',
  description:
    'Fetch messages from a conversation, newest first, each with fromMe (true when you sent it), parentMessageId (set on thread replies) and threadReplyCount. Pass threadParentId to read only that thread. Direct messages are readable only on personal owner connections, and only DMs you are in. Always paginate — large threads may have thousands of messages. This tool never silently truncates. If hasMore is true, call again with cursor.',
  inputSchema,
  annotations: { readOnlyHint: true },
  handler: async (input, ctx) => {
    const conversation = await prisma.conversation.findUnique({
      where: { id: input.conversationId },
      select: { id: true, type: true, projectId: true, accountId: true },
    })

    if (!conversation) {
      return makeError('not_found', 'Conversation not found')
    }

    if (isProjectWorkspace(ctx) && conversation.type !== 'PROJECT_CHAT') {
      return makeError('not_found', 'Conversation not found or access denied')
    }

    // Access check: handle IMPORTED conversations via account BD clause
    if (conversation.type === 'IMPORTED') {
      if (!conversation.accountId) {
        return makeError('not_found', 'IMPORTED conversation has no account')
      }
      const allowed = await prisma.account.findFirst({
        where: {
          ...bdWhereClause(ctx.userId, ctx.role),
          id: conversation.accountId,
          deletedAt: null,
        },
        select: { id: true },
      })
      if (!allowed) {
        return makeError('not_found', 'Conversation not found or access denied')
      }
    } else if (conversation.type === 'DIRECT') {
      if (!hasFullOwnerReadAccess(ctx)) {
        return makeError('not_found', 'Conversation not found or access denied')
      }
      const access = await checkConversationAccess(ctx.userId, ctx.role, conversation.id, 'read')
      if (!access.ok) {
        return makeError('not_found', 'Conversation not found or access denied')
      }
    } else {
      // PROJECT_CHAT or CHANNEL
      const ok = await canAccessChannelOrProjectChat(ctx.userId, ctx.role, conversation)
      const memberOk =
        !isProjectWorkspace(ctx) || (await isProjectMember(ctx.userId, conversation.projectId))
      if (!ok || !memberOk) {
        return makeError('not_found', 'Conversation not found or access denied')
      }
    }

    // Build where clause for messages
    const threadFilter = input.threadParentId ? { parentMessageId: input.threadParentId } : {}
    let where: Record<string, unknown> = {
      conversationId: input.conversationId,
      deletedAt: null,
      ...threadFilter,
    }

    // Handle pagination
    if (input.before) {
      const beforeDate = new Date(input.before)
      where = { ...where, sentAt: { lt: beforeDate } }
    } else if (input.cursor) {
      const decoded = decodeCursor(input.cursor)
      if (!decoded) {
        return makeError('invalid_input', 'Invalid cursor')
      }
      where = { ...where, ...keysetWhere('sentAt', decoded) }
    }

    // Count total messages
    const totalCount = await prisma.message.count({
      where: {
        conversationId: input.conversationId,
        deletedAt: null,
        ...threadFilter,
      },
    })

    // Fetch messages (DESC by sentAt for most recent first)
    const messages = await prisma.message.findMany({
      where,
      orderBy: [{ sentAt: 'desc' }, { id: 'desc' }],
      take: input.limit,
      include: {
        sender: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
          },
        },
        accountContact: {
          select: {
            id: true,
            name: true,
            platformIdentifiers: true,
          },
        },
        attachments: {
          where: { deletedAt: null },
          select: {
            id: true,
            fileName: true,
            fileType: true,
            fileSize: true,
            storageKey: true,
            mimeType: true,
          },
        },
      },
    })

    // Map to response shape
    const items: MessageItem[] = await Promise.all(
      messages.map(async (msg: (typeof messages)[number]) => {
        let sender: Sender
        let direction: 'inbound' | 'outbound' | 'internal'

        if (msg.senderType === 'TEAM_MEMBER') {
          sender = {
            id: msg.senderId || undefined,
            name: msg.sender ? `${msg.sender.firstName} ${msg.sender.lastName}`.trim() : 'Unknown',
            isClient: false,
          }
          direction = conversation.type === 'PROJECT_CHAT' ? 'internal' : 'outbound'
        } else if (msg.senderType === 'CLIENT_CONTACT') {
          const handle =
            msg.accountContact?.platformIdentifiers &&
            typeof msg.accountContact.platformIdentifiers === 'object'
              ? Object.values(msg.accountContact.platformIdentifiers as Record<string, unknown>)[0]
              : undefined
          sender = {
            id: msg.accountContactId || undefined,
            name: msg.accountContact?.name || 'Unknown',
            isClient: true,
            platformHandle: handle ? String(handle) : undefined,
          }
          direction = 'inbound'
        } else {
          // EXTERNAL
          sender = {
            name: msg.externalSenderName || 'External',
            isClient: true,
          }
          direction = 'inbound'
        }

        const attachments: Attachment[] = await Promise.all(
          (conversation.type === 'IMPORTED' && !hasFullOwnerReadAccess(ctx)
            ? []
            : msg.attachments
          ).map(async (att: (typeof msg.attachments)[number]) => {
            const url = isProjectWorkspace(ctx)
              ? null
              : await presignAttachmentUrl(att.storageKey, att.fileName, att.mimeType)
            return {
              id: att.id,
              fileName: att.fileName,
              fileType: att.fileType,
              sizeBytes: att.fileSize,
              url,
            }
          }),
        )

        return {
          id: msg.id,
          sentAt: msg.sentAt.toISOString(),
          direction,
          sender,
          fromMe: msg.senderType === 'TEAM_MEMBER' && msg.senderId === ctx.userId,
          body: hasFullOwnerReadAccess(ctx)
            ? msg.content
            : (agentMessageContent({ ...msg, conversationType: conversation.type }) ??
              '[Message withheld pending commercial review.]'),
          attachments,
          parentMessageId: msg.parentMessageId ?? null,
          threadReplyCount: msg.threadReplyCount ?? 0,
        }
      }),
    )

    const { hasMore, nextCursor } = paginateRows(
      messages,
      input.limit,
      (m: (typeof messages)[number]) => ({ createdAt: m.sentAt.toISOString(), id: m.id }),
      totalCount,
    )

    return makeOk({
      items,
      totalCount,
      hasMore,
      nextCursor,
    })
  },
})
