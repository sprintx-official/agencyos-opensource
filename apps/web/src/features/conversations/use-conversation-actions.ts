import { useEffect, useMemo } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { api } from '@/shared/lib/api'
import { usePinnedConversationsStore } from '@/features/conversations/pinned-conversations-store'
import type { ChatNotification } from '@/shared/lib/chat-store'
import { renameChannel, archiveChannel } from '@/features/channels/api'
import type { ConversationInfo } from './types'
import type { MentionRow } from './components/mentions-section'

const INTERNAL_TYPES = ['CHANNEL', 'PROJECT_CHAT', 'DIRECT']

export function useMentionRows(conversations: ConversationInfo[]) {
  const { data: notifications = [] } = useQuery<ChatNotification[]>({
    queryKey: ['notifications', 'mentions'],
    queryFn: async () => {
      const res = await api.get('/notifications', {
        params: { section: 'unread', type: 'MENTION', limit: 50 },
      })
      return Array.isArray(res.data?.data) ? res.data.data : []
    },
    refetchInterval: 30000,
  })

  const mentionRows = useMemo((): MentionRow[] => {
    const rows: MentionRow[] = []
    for (const n of notifications) {
      if (n.type !== 'MENTION' || n.isRead) continue
      const cid = n.conversation?.id
      if (!cid) continue
      const conv = conversations.find((c) => c.id === cid)
      if (conv && !INTERNAL_TYPES.includes(conv.type)) continue
      rows.push({
        notificationId: n.id,
        conversationId: cid,
        conversationTitle:
          conv?.title ?? conv?.project?.name ?? conv?.account?.name ?? 'Conversation',
        snippet: n.message?.content?.slice(0, 80) ?? '',
        senderName: n.message?.sender
          ? `${n.message.sender.firstName} ${n.message.sender.lastName}`
          : 'Someone',
        createdAt: n.createdAt,
      })
    }
    return rows
  }, [notifications, conversations])

  const mentionedConversationIds = useMemo(
    () => new Set(mentionRows.map((r) => r.conversationId)),
    [mentionRows],
  )

  return { mentionRows, mentionedConversationIds }
}

export function useConversationActions(onArchived: (id: string) => void) {
  const queryClient = useQueryClient()
  const setPinnedIds = usePinnedConversationsStore((s) => s.setPinnedIds)
  const addPinnedLocal = usePinnedConversationsStore((s) => s.add)
  const removePinnedLocal = usePinnedConversationsStore((s) => s.remove)

  const { data: pinnedData } = useQuery<string[]>({
    queryKey: ['pinned-conversations'],
    queryFn: async () => {
      const res = await api.get('/pinned-conversations')
      return res.data.data as string[]
    },
  })

  useEffect(() => {
    if (pinnedData) setPinnedIds(pinnedData)
  }, [pinnedData, setPinnedIds])

  const invalidateConversations = () =>
    queryClient.invalidateQueries({ queryKey: ['conversations'] })

  const pin = useMutation({
    mutationFn: async (conversationId: string) => {
      await api.post(`/pinned-conversations/${conversationId}`)
    },
    onMutate: (conversationId) => addPinnedLocal(conversationId),
    onError: (_err, conversationId) => {
      removePinnedLocal(conversationId)
      toast.error('Failed to pin')
    },
    onSuccess: invalidateConversations,
  })

  const unpin = useMutation({
    mutationFn: async (conversationId: string) => {
      await api.delete(`/pinned-conversations/${conversationId}`)
    },
    onMutate: (conversationId) => removePinnedLocal(conversationId),
    onError: (_err, conversationId) => {
      addPinnedLocal(conversationId)
      toast.error('Failed to unpin')
    },
    onSuccess: invalidateConversations,
  })

  const markRead = useMutation({
    mutationFn: (id: string) => api.patch(`/notifications/conversations/${id}/read`),
    onSuccess: () => {
      invalidateConversations()
      queryClient.invalidateQueries({ queryKey: ['notifications'] })
    },
    onError: () => toast.error('Failed to mark as read'),
  })

  const rename = useMutation({
    mutationFn: async ({ id, name }: { id: string; name: string }) => {
      await renameChannel(id, { name })
    },
    onSuccess: () => {
      invalidateConversations()
      toast.success('Channel renamed')
    },
    onError: () => toast.error('Failed to rename channel'),
  })

  const archive = useMutation({
    mutationFn: archiveChannel,
    onSuccess: (_data, archivedId) => {
      invalidateConversations()
      toast.success('Channel archived')
      onArchived(archivedId)
    },
    onError: () => toast.error('Failed to archive channel'),
  })

  return { pin, unpin, markRead, rename, archive }
}
