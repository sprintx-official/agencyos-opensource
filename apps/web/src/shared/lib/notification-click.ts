import type { ChatNotification } from './chat-store'
import { deepLinkFrom } from './deep-link'

function meetingEntityId(n: ChatNotification): string | null {
  return n.entityType === 'MEETING' && n.entityId ? n.entityId : null
}

function meetingIdFromNotification(n: ChatNotification): string | undefined {
  const entityId = meetingEntityId(n)
  if (!entityId) return undefined
  return entityId.endsWith(':start') ? entityId.slice(0, -':start'.length) : entityId
}

export function scheduledStartMeetingIdFromNotification(n: ChatNotification): string | null {
  if (n.type !== 'MEETING_REMINDER') return null
  const entityId = meetingEntityId(n)
  if (!entityId?.endsWith(':start')) return null
  return entityId.slice(0, -':start'.length)
}

export function notificationDeepLink(n: ChatNotification, recipientRole?: string | null): string {
  return deepLinkFrom({
    type: n.type,
    recipientRole,
    projectId: n.conversation?.projectId ?? n.projectId ?? null,
    conversationId: n.conversation?.id,
    messageId: n.messageId ?? n.message?.id,
    parentMessageId: n.parentMessageId ?? undefined,
    taskId: n.entityType === 'TASK' && n.entityId ? n.entityId.split(':')[0] : undefined,
    meetingId: meetingIdFromNotification(n),
    opportunityId:
      n.type === 'OPPORTUNITY_COMMENT_MENTION' && n.entityType === 'OPPORTUNITY'
        ? n.entityId?.split(':')[0]
        : undefined,
  })
}
