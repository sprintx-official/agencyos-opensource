import { useQuery } from '@tanstack/react-query'
import { isForwardableConversationType, type ConversationInfo } from '@agencyos/types'
import { api } from '@/shared/lib/api'

export type ForwardTargetKind = 'project' | 'channel' | 'direct'

export interface ForwardTarget {
  id: string
  kind: ForwardTargetKind
  label: string
  sublabel?: string
}

interface UseForwardTargetsOptions {
  enabled?: boolean
  currentUserId?: string
  excludeConversationId?: string
  search?: string
}

function classify(c: ConversationInfo, currentUserId: string | undefined): ForwardTarget | null {
  if (!isForwardableConversationType(c.type)) return null
  switch (c.type) {
    case 'PROJECT_CHAT':
      return {
        id: c.id,
        kind: 'project',
        label: c.project?.name ?? c.title ?? 'Project chat',
        sublabel: c.account?.name ?? undefined,
      }
    case 'CHANNEL':
      return { id: c.id, kind: 'channel', label: c.title?.trim() || 'Channel' }
    case 'DIRECT': {
      const members = c.members ?? []
      const peer = currentUserId ? members.find((m) => m.userId !== currentUserId) : members[0]
      const label = peer ? `${peer.user.firstName} ${peer.user.lastName}`.trim() : 'Direct message'
      return { id: c.id, kind: 'direct', label: label || 'Direct message' }
    }
    default:
      return null
  }
}

export function useForwardTargets(options: UseForwardTargetsOptions = {}) {
  const { enabled = true, currentUserId, excludeConversationId, search } = options
  const trimmed = search?.trim() ?? ''

  return useQuery<ForwardTarget[]>({
    queryKey: ['forward-targets', trimmed],
    enabled,
    queryFn: async () => {
      const params: Record<string, string | number> = { limit: 100 }
      if (trimmed) params.search = trimmed
      const res = await api.get<{ data: ConversationInfo[] }>('/import/conversations', {
        params,
      })
      const conversations = res.data.data ?? []
      const targets = conversations
        .map((c) => classify(c, currentUserId))
        .filter((t): t is ForwardTarget => t !== null)
      return excludeConversationId ? targets.filter((t) => t.id !== excludeConversationId) : targets
    },
  })
}
