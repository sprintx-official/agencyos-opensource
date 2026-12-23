import type { Socket } from 'socket.io'
import { QUOTED_MESSAGE_SELECT, USER_PUBLIC_SELECT } from '../lib/prisma-selects'
import { LATEST_THREAD_REPLY_INCLUDE } from '../lib/message-thread-preview'

export interface AuthSocket extends Socket {
  userId?: string
  userRole?: string
  platform?: 'web' | 'mobile'
}

export const MESSAGE_INCLUDE = {
  sender: { select: USER_PUBLIC_SELECT },
  quotedMessage: { select: QUOTED_MESSAGE_SELECT },
  parentMessage: {
    select: { id: true, content: true, sender: { select: USER_PUBLIC_SELECT } },
  },
  reactions: { include: { user: { select: USER_PUBLIC_SELECT } } },
  threadReplies: LATEST_THREAD_REPLY_INCLUDE,
} as const

export function room(conversationId: string) {
  return `conversation:${conversationId}`
}

export function rejectInvalid(
  schema: { safeParse: (data: unknown) => { success: boolean } },
  data: unknown,
  callback?: (res: { ok: boolean; error?: string }) => void,
): boolean {
  if (schema.safeParse(data).success) return false
  callback?.({ ok: false, error: 'invalid-payload' })
  return true
}
