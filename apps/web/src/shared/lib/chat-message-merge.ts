import type { ChatMessage } from './chat-store'

function clientMessageId(message: ChatMessage): string | null {
  if (message.clientMessageId) return message.clientMessageId
  const metaId = message.metadata?.clientMessageId
  return typeof metaId === 'string' ? metaId : null
}

function orderBySequenceThenTime(a: ChatMessage, b: ChatMessage) {
  if (a.serverSeq != null && b.serverSeq != null && a.serverSeq !== b.serverSeq) {
    return a.serverSeq - b.serverSeq
  }
  if (a.sentAt !== b.sentAt) return a.sentAt.localeCompare(b.sentAt)
  return a.id.localeCompare(b.id)
}

function isClientOnly(message: ChatMessage): boolean {
  return message.id.startsWith('pending-') || message.errored === true
}

function preferMessage(current: ChatMessage, next: ChatMessage): ChatMessage {
  if (isClientOnly(current) && !isClientOnly(next)) return next
  if (!isClientOnly(current) && isClientOnly(next)) return current
  return next
}

function dedupeChatMessages(messages: ChatMessage[]): ChatMessage[] {
  const result: ChatMessage[] = []
  const keyToIndex = new Map<string, number>()

  for (const message of messages) {
    const keys = [`id:${message.id}`]
    const clientId = clientMessageId(message)
    if (clientId) keys.push(`client:${clientId}`)

    const existingIndex = keys
      .map((key) => keyToIndex.get(key))
      .find((index): index is number => index != null)

    if (existingIndex == null) {
      const index = result.push(message) - 1
      for (const key of keys) keyToIndex.set(key, index)
      continue
    }

    const existing = result[existingIndex]
    if (!existing) continue
    const preferred = preferMessage(existing, message)
    result[existingIndex] = preferred
    for (const key of keys) keyToIndex.set(key, existingIndex)
  }

  return result
}

export function mergeChatMessages(existing: ChatMessage[], incoming: ChatMessage[]) {
  if (incoming.length === 0) return existing

  const incomingById = new Map(incoming.map((message) => [message.id, message]))
  const incomingByClientId = new Map(
    incoming
      .map((message) => [clientMessageId(message), message] as const)
      .filter((entry): entry is readonly [string, ChatMessage] => !!entry[0]),
  )
  const consumedIncomingIds = new Set<string>()

  const merged = existing.map((message) => {
    const replacement =
      incomingById.get(message.id) ??
      (clientMessageId(message) ? incomingByClientId.get(clientMessageId(message)!) : undefined)
    if (!replacement) return message
    consumedIncomingIds.add(replacement.id)
    if (isClientOnly(replacement) && !isClientOnly(message)) return message
    return replacement
  })

  const existingIds = new Set(merged.map((message) => message.id))
  const append = incoming
    .filter((message) => !consumedIncomingIds.has(message.id) && !existingIds.has(message.id))
    .sort(orderBySequenceThenTime)

  if (append.length === 0) return dedupeChatMessages(merged)
  return dedupeChatMessages([...merged, ...append].sort(orderBySequenceThenTime))
}
