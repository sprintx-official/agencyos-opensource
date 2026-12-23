import { listConversationMedia } from '../../shared/lib/conversation-media'
import { checkConversationAccess } from '../../shared/lib/conversation-access'
import type { MediaListResponse } from '@agencyos/types'

type ConversationMediaAccess =
  | { ok: true; data: MediaListResponse }
  | { ok: false; status: 403 | 404 }

export async function getConversationMediaForCaller(params: {
  callerId: string
  callerRole: string
  conversationId: string
  type: 'media' | 'files' | 'links'
  cursor?: string
  cursorId?: string
  limit: number
}): Promise<ConversationMediaAccess> {
  const access = await checkConversationAccess(
    params.callerId,
    params.callerRole,
    params.conversationId,
    'read',
  )

  if (!access.ok) {
    return { ok: false, status: access.reason === 'not-found' ? 404 : 403 }
  }

  const data = await listConversationMedia({
    conversationId: params.conversationId,
    type: params.type,
    cursor: params.cursor,
    cursorId: params.cursorId,
    limit: params.limit,
  })

  return { ok: true, data }
}
