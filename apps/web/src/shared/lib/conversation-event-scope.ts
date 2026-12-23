export function shouldApplyConversationEvent(
  currentConversationId: string | undefined,
  eventConversationId?: string | null,
): boolean {
  return !eventConversationId || eventConversationId === currentConversationId
}
