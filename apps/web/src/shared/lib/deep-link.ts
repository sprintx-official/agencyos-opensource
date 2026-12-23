export interface NotificationDeepLinkPayload {
  type?: string
  recipientRole?: string | null
  projectId?: string | null
  conversationId?: string
  huddleId?: string
  messageId?: string
  parentMessageId?: string
  taskId?: string
  blockerId?: string
  deliverableId?: string
  meetingId?: string
  opportunityId?: string
}

export function deepLinkFrom(payload: NotificationDeepLinkPayload): string {
  const {
    type,
    recipientRole,
    projectId,
    conversationId,
    messageId,
    parentMessageId,
    taskId,
    blockerId,
    deliverableId,
    meetingId,
    huddleId,
    opportunityId,
  } = payload

  if (type === 'TASK_ASSIGNED' || type === 'TASK_DUE' || type === 'TASK_COMMENT_MENTION') {
    if (taskId) return `/tasks/${taskId}`
  }
  if (type === 'BLOCKER_ASSIGNED' || type === 'BLOCKER_DUE' || type === 'BLOCKER_MENTIONED') {
    if (blockerId) return `/blockers/${blockerId}`
  }
  if (type === 'DELIVERABLE_COMPLETED' && projectId && deliverableId) {
    return `/projects/${projectId}/deliverables/${deliverableId}`
  }
  if (type === 'PROJECT_UPDATE' && projectId) {
    return `/projects/${projectId}`
  }
  if (type === 'CALENDAR_REMINDER' && !conversationId) {
    return '/calendar'
  }
  if (
    type === 'LEAVE_REQUESTED' ||
    type === 'LEAVE_APPROVED' ||
    type === 'LEAVE_REJECTED' ||
    type === 'LEAVE_REVOKED'
  ) {
    return recipientRole === 'OWNER' ? '/leaves-admin' : '/attendance?tab=leaves'
  }
  if (type === 'MEETING_REMINDER' && meetingId) {
    return `/meetings/${encodeURIComponent(meetingId)}`
  }
  if (type === 'OPPORTUNITY_COMMENT_MENTION' && opportunityId) {
    return `/opportunities/${encodeURIComponent(opportunityId)}`
  }
  if (conversationId) {
    const params = new URLSearchParams()
    if (type === 'CALL_INCOMING' && huddleId) {
      params.set('joinHuddle', huddleId)
    } else if ((type === 'THREAD_REPLY' || type === 'CALENDAR_REMINDER') && parentMessageId) {
      params.set('thread', parentMessageId)
      if (messageId) params.set('message', messageId)
    } else if (messageId) {
      params.set('message', messageId)
    }
    const query = params.toString()
    return query ? `/conversations/${conversationId}?${query}` : `/conversations/${conversationId}`
  }
  if (meetingId) return `/meetings/${encodeURIComponent(meetingId)}`
  if (projectId) return `/projects/${projectId}`
  return '/'
}
