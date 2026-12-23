interface ChatMessagesUrlInput {
  conversationId: string
  projectId?: string
  isDmMode: boolean
  isChannelMode: boolean
}

export function chatMessagesUrl({
  conversationId,
  projectId,
  isDmMode,
  isChannelMode,
}: ChatMessagesUrlInput): string {
  if (isDmMode) return `/dms/${conversationId}/messages`
  if (isChannelMode) return `/channels/${conversationId}/messages`
  return `/projects/${projectId}/chat/messages`
}
