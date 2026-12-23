import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import type { TeamsChat } from '@agencyos/types'
import type { ConversationInfo } from '@/features/conversations/types'
import { teamsConversation } from '@/features/microsoft-teams/teams-presentation'
import { api } from '@/shared/lib/api'
import { useAuthStore } from '@/shared/lib/auth'

export function useAccountConversations(accountId: string | undefined) {
  const userId = useAuthStore((state) => state.user?.id)
  const imports = useQuery<ConversationInfo[]>({
    queryKey: ['account-workspace', 'conversations', accountId, userId],
    enabled: !!accountId,
    queryFn: async () =>
      (
        await api.get('/import/conversations', {
          params: { accountId, includeProjectChats: '1', limit: 100 },
        })
      ).data.data,
  })
  const teams = useQuery<TeamsChat[]>({
    queryKey: ['account-workspace', 'conversations', 'teams', accountId, userId],
    enabled: !!accountId,
    refetchInterval: 15000,
    queryFn: async () =>
      (await api.get('/microsoft-teams/chats', { params: { accountId } })).data.data,
  })
  const data = useMemo(
    () => [...(imports.data ?? []), ...(teams.data ?? []).map(teamsConversation)],
    [imports.data, teams.data],
  )
  return { ...imports, data, teamsError: teams.isError, retryTeams: teams.refetch }
}
