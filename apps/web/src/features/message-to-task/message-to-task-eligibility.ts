import type { ChatMessage } from '@/shared/lib/chat-store'
import { BD_ROLES } from '@agencyos/types'

const TASK_CREATOR_ROLES = new Set<string>(['OWNER', ...BD_ROLES, 'BUILDER'])

export function canConvertMessageToTask(
  role: string | null | undefined,
  message: ChatMessage,
  state: { isPending: boolean; isErrored: boolean },
): boolean {
  return (
    TASK_CREATOR_ROLES.has(role ?? '') &&
    !state.isPending &&
    !state.isErrored &&
    !message.deletedAt &&
    message.messageType !== 'SYSTEM'
  )
}
