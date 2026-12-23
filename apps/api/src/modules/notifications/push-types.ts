export interface PushPayload {
  type: string
  title: string
  body: string
  tag: string
  projectId: string | null
  conversationId?: string
  huddleId?: string
  callKind?: 'audio' | 'video'
  callerId?: string
  callerName?: string
  callerAvatarUrl?: string | null
  ringingReceipt?: string
  expiresAt?: string
  direct?: boolean
  messageId?: string
  parentMessageId?: string
  taskId?: string
  blockerId?: string
  deliverableId?: string
  meetingId?: string
  opportunityId?: string
  badge?: number
  seq?: number
}

export interface PushSendResult {
  subscriptions: number
  attempted: number
  sent: number
  failed: number
  invalidated: number
}

export function emptyPushSendResult(subscriptions = 0): PushSendResult {
  return {
    subscriptions,
    attempted: 0,
    sent: 0,
    failed: 0,
    invalidated: 0,
  }
}
