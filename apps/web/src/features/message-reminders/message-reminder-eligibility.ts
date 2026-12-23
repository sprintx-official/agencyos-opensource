import type { ChatMessage } from '@/shared/lib/chat-store'
import { BD_ROLES } from '@agencyos/types'

const reminderRoles = new Set<string>(['OWNER', ...BD_ROLES, 'HR', 'BUILDER'])

export function canSetMessageReminder(
  role: string | null | undefined,
  message: ChatMessage,
  state: { isPending: boolean; isErrored: boolean },
) {
  return (
    reminderRoles.has(role ?? '') &&
    !state.isPending &&
    !state.isErrored &&
    !message.deletedAt &&
    message.messageType !== 'SYSTEM'
  )
}
