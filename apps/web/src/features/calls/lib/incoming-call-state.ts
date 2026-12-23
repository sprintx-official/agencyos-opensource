export function canAcceptIncomingCall(args: {
  activeConversationId: string | null
  windowConversationId: string | null
  incomingConversationId?: string | null
}): boolean {
  if (args.activeConversationId) return false
  if (args.windowConversationId) return false
  return true
}
