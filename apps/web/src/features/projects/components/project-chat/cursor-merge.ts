export interface ConversationCursor {
  userId: string
  deliveredSeq: number
  readSeq: number
}

export function mergeCursor(
  cursors: ConversationCursor[],
  event: ConversationCursor,
): ConversationCursor[] {
  const prev = cursors.find((c) => c.userId === event.userId)
  const readSeq = Math.max(prev?.readSeq ?? 0, event.readSeq)
  const deliveredSeq = Math.max(prev?.deliveredSeq ?? 0, event.deliveredSeq, readSeq)
  return [
    ...cursors.filter((c) => c.userId !== event.userId),
    { userId: event.userId, deliveredSeq, readSeq },
  ]
}
