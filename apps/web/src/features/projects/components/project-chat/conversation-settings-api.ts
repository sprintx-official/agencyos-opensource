import { useQuery } from '@tanstack/react-query'
import { api } from '@/shared/lib/api'
import type { ConversationPhoto } from '../../api/photos'

export interface ConversationSettings {
  recordHuddlesByDefault: boolean
  canManage: boolean
  photo?: ConversationPhoto
}

export async function fetchConversationSettings(
  conversationId: string,
): Promise<ConversationSettings> {
  return (await api.get(`/conversation-settings/${conversationId}`)).data.data
}

export async function saveConversationSettings(
  conversationId: string,
  recordHuddlesByDefault: boolean,
): Promise<ConversationSettings> {
  return (await api.patch(`/conversation-settings/${conversationId}`, { recordHuddlesByDefault }))
    .data.data
}

export function useConversationSettings(conversationId: string | undefined, enabled: boolean) {
  return useQuery({
    queryKey: ['conversation-settings', conversationId],
    enabled: enabled && !!conversationId,
    staleTime: 60_000,
    queryFn: () => fetchConversationSettings(conversationId!),
  })
}
