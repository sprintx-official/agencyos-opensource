export function chatDraftKey(scopeId: string, parentMessageId?: string): string {
  return `chat-draft-v1:${scopeId}:${parentMessageId ?? 'main'}`
}
