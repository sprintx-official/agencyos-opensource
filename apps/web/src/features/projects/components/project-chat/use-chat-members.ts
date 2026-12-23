import { useEffect, useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { toast } from 'sonner'
import { isBdEquivalent, type AuthUser, type ProjectMemberInfo } from '@agencyos/types'
import { api } from '@/shared/lib/api'
import { isProjectLeadBuilder } from '../project-member-permissions'
import type { ChatUser } from '@/shared/lib/chat-store'
import { usePresenceStore } from '@/shared/lib/presence-store'
import { GHAZI_USER_ID } from '@/features/projects/ghazi'
import { useDm } from '@/features/conversations/api/dms'
import type { ChatHeaderMembersAction } from './chat-header'

type Member = { user: ChatUser; isOnline: boolean }

const EMPTY_MEMBERS: Member[] = []
const GHAZI_MEMBER: Member = {
  user: {
    id: GHAZI_USER_ID,
    firstName: 'Ghazi',
    lastName: '',
    avatarUrl: null,
    role: 'OWNER',
    email: 'ghazi@system.agencyos',
    designation: 'AI',
  },
  isOnline: false,
}

interface UseChatMembersInput {
  conversationId: string
  projectId: string | undefined
  isDmMode: boolean
  isChannelMode: boolean
  isProjectMode: boolean
  userId: string | undefined
  authUser: AuthUser | null
  role: string | null | undefined
  canManageChannel?: boolean
  onOpenMembers: () => void
}

export function useChatMembers({
  conversationId,
  projectId,
  isDmMode,
  isChannelMode,
  isProjectMode,
  userId,
  authUser,
  role,
  canManageChannel,
  onOpenMembers,
}: UseChatMembersInput) {
  const membersUrl = isDmMode
    ? null
    : isChannelMode
      ? `/channels/${conversationId}/members`
      : `/projects/${projectId}/chat/members`

  const { data: membersData, error: membersError } = useQuery<Member[]>({
    queryKey: ['chat-members', conversationId],
    enabled: !isDmMode && !!membersUrl,
    queryFn: async () => {
      const res = await api.get(membersUrl!)
      return res.data.data
    },
  })

  const { data: projectMembers } = useQuery<ProjectMemberInfo[]>({
    queryKey: ['projects', projectId, 'members'],
    enabled: isProjectMode && !!projectId,
    queryFn: async () => (await api.get(`/projects/${projectId}/members`)).data.data,
  })

  const { data: dmData } = useDm(isDmMode ? conversationId : null)
  const onlineUserIds = usePresenceStore((s) => s.onlineUserIds)
  const dmOther = isDmMode ? (dmData?.members.find((m) => m.userId !== userId)?.user ?? null) : null
  const dmOtherOnline = dmOther ? onlineUserIds.has(dmOther.id) : false

  const members = useMemo<Member[]>(() => {
    if (isDmMode) {
      const list: Member[] = []
      if (dmOther) list.push({ user: dmOther, isOnline: dmOtherOnline })
      if (authUser) {
        list.push({
          user: {
            id: authUser.id,
            firstName: authUser.firstName ?? '',
            lastName: authUser.lastName ?? '',
            avatarUrl: authUser.avatarUrl ?? null,
            role: authUser.role ?? null,
            email: authUser.email ?? null,
          },
          isOnline: true,
        })
      }
      return list.length ? list : EMPTY_MEMBERS
    }
    return membersData || EMPTY_MEMBERS
  }, [isDmMode, dmOther, dmOtherOnline, membersData, authUser])

  const chatMembers = useMemo<Member[]>(() => {
    if (!isProjectMode) return members
    if (members.some((m) => m.user.id === GHAZI_USER_ID)) return members
    return [...members, GHAZI_MEMBER]
  }, [isProjectMode, members])

  useEffect(() => {
    if (!membersError) return
    const status = (membersError as { response?: { status?: number } })?.response?.status
    if (status === 403) toast.error('You no longer have access to this chat')
  }, [membersError])

  const onlineCount = members.filter((m) => m.isOnline).length

  const showMembersUi = isProjectMode || isChannelMode
  const canManageMembers = isChannelMode
    ? Boolean(canManageChannel)
    : isProjectMode
      ? role === 'OWNER' || isBdEquivalent(role) || isProjectLeadBuilder(projectMembers, userId)
      : false
  const membersAction = useMemo<ChatHeaderMembersAction | undefined>(
    () => (showMembersUi ? { canManage: canManageMembers, onOpen: onOpenMembers } : undefined),
    [showMembersUi, canManageMembers, onOpenMembers],
  )

  return { members, chatMembers, dmOther, dmOtherOnline, onlineCount, membersAction }
}
