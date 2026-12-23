import type {
  ConversationInfo,
  MessageInfo,
  TeamsChat,
  TeamsMessage,
  UserPublic,
} from '@agencyos/types'

export interface TeamsMessagePage {
  items: TeamsMessage[]
  totalPages: number
}
export function teamsConversation(chat: TeamsChat): ConversationInfo {
  const updatedAt = chat.lastSyncedAt ?? new Date(0).toISOString()
  return {
    id: `teams:${chat.id}`,
    teamsChatId: chat.id,
    teamsWebUrl: chat.webUrl,
    type: 'IMPORTED',
    accountId: chat.accountId,
    projectId: chat.projectId,
    accountContactId: null,
    platform: 'TEAMS',
    title: chat.title,
    account: chat.account ?? null,
    project: chat.project ?? null,
    salesChannel: null,
    createdAt: chat.lastMessage?.sentAt ?? updatedAt,
    updatedAt,
    isPinned: false,
    messageCount: chat.messageCount,
    unreadCount: 0,
    lastMessage: chat.lastMessage
      ? {
          id: chat.lastMessage.id,
          content: chat.lastMessage.body,
          sentAt: chat.lastMessage.sentAt,
          senderType: 'CLIENT_CONTACT',
          externalSenderName: chat.lastMessage.author,
        }
      : null,
  }
}
export type TeamsStaff = UserPublic & { role: string }

export function teamsDisplayMessage(
  message: TeamsMessage,
  conversation: ConversationInfo,
  staff: TeamsStaff[],
): MessageInfo {
  const normalized = (value: string) => value.trim().replace(/\s+/g, ' ').toLowerCase()
  const matches = staff.filter(
    (user) =>
      user.role !== 'CLIENT' &&
      normalized(`${user.firstName} ${user.lastName}`) === normalized(message.author),
  )
  const sender = matches.length === 1 ? matches[0] : null
  return {
    id: message.id,
    conversationId: conversation.id,
    senderType: sender ? 'TEAM_MEMBER' : 'CLIENT_CONTACT',
    senderId: sender?.id ?? null,
    sender,
    accountContactId: null,
    externalSenderName: message.author,
    content: message.deleted ? 'Message deleted in Teams' : message.body,
    platform: 'TEAMS',
    messageType: 'TEXT',
    sentAt: message.sentAt,
    createdAt: message.sentAt,
    importedAt: null,
    importBatchId: null,
    deliverableId: null,
    projectId: conversation.projectId,
    accountId: conversation.accountId ?? '',
    isEdited: false,
    attachments: [],
  }
}
export function mergeTeamsPages(pages: TeamsMessagePage[]): TeamsMessage[] {
  const messages = new Map<string, TeamsMessage>()
  for (const page of pages)
    for (const message of page.items) {
      if (!messages.has(message.id)) messages.set(message.id, message)
    }
  return [...messages.values()].sort(
    (a, b) =>
      new Date(a.sentAt).getTime() - new Date(b.sentAt).getTime() || a.id.localeCompare(b.id),
  )
}
