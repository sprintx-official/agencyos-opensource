import { api } from './api'
import { useChatStore, type ChatMessage } from './chat-store'

const DELTA_PAGE_LIMIT = 200

interface DeltaResponse {
  rows: ChatMessage[]
  hasMore: boolean
}

function highestSeq(messages: ChatMessage[]): number {
  let max = 0
  for (const message of messages) {
    const seq = message.updatedSeq ?? message.serverSeq ?? 0
    if (seq > max) max = seq
  }
  return max
}

function currentHighWaterSeq(): number {
  const state = useChatStore.getState()
  const threadSeq = Object.values(state.threadMessages).reduce(
    (max, replies) => Math.max(max, highestSeq(replies)),
    0,
  )
  return Math.max(highestSeq(state.messages), threadSeq)
}

function applyDeltaRow(row: ChatMessage): void {
  const store = useChatStore.getState()
  if (row.deletedAt) {
    store.deleteMessage(row.id, row.parentMessageId)
    return
  }
  if (row.parentMessageId) {
    store.addThreadMessage(row.parentMessageId, row, { countUnread: false })
    if (row.alsoSendToMain) store.mergeMessages([row])
    return
  }
  store.updateMessage(row)
}

// Merges rows newer than updatedSeq instead of replacing the store, which would drop outbox acks mid-flight
export async function resyncConversationAfterReconnect(conversationId: string): Promise<void> {
  let afterSeq = currentHighWaterSeq()
  for (;;) {
    const res = await api.get<DeltaResponse>(`/conversations/${conversationId}/messages/delta`, {
      params: { afterSeq, limit: DELTA_PAGE_LIMIT },
    })
    const { rows, hasMore } = res.data
    for (const row of rows) applyDeltaRow(row)
    const last = rows[rows.length - 1]
    if (last) afterSeq = last.updatedSeq ?? last.serverSeq ?? afterSeq
    if (!hasMore) break
  }
}
