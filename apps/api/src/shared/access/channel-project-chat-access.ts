import { logger } from '../lib/logger'
import { checkConversationAccess } from '../lib/conversation-access'
import { checkProjectAccess } from './project-access'

// Unlike lib/conversation-access, this denies IMPORTED/DIRECT conversations and HR on anything but channels and project chats.
export async function canAccessChannelOrProjectChat(
  userId: string,
  role: string,
  conversation: { id: string; type: string; projectId: string | null },
): Promise<boolean> {
  if (role === 'HR' && conversation.type !== 'CHANNEL' && conversation.type !== 'PROJECT_CHAT') {
    return false
  }
  if (conversation.type === 'CHANNEL') {
    if (role === 'CLIENT') return false
    return (await checkConversationAccess(userId, role, conversation.id, 'read')).ok
  }
  if (conversation.type === 'PROJECT_CHAT' && conversation.projectId) {
    return checkProjectAccess(userId, role, conversation.projectId)
  }
  logger.warn(
    { conversationId: conversation.id, type: conversation.type },
    'canAccessChannelOrProjectChat called for unsupported conversation type — denying',
  )
  return false
}
