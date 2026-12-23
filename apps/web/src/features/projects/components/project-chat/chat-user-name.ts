import type { ChatUser } from '@/shared/lib/chat-store'

export function chatUserName(user: Pick<ChatUser, 'firstName' | 'lastName'>): string {
  return [user.firstName, user.lastName]
    .map((part) => part.trim())
    .filter(Boolean)
    .join(' ')
}
