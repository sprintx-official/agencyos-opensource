import { useAllUsers } from '@/shared/hooks/use-all-users'
import { useQuery } from '@tanstack/react-query'
import { api } from '@/shared/lib/api'
import { useAuthStore } from '@/shared/lib/auth'
import type { ProjectMemberInfo, User, UserRole } from '@agencyos/types'
import {
  implicitAccessFor,
  type ShareCandidate,
  type SharePerson,
} from '@/shared/components/share-dialog'
import {
  useShareFile,
  useRemoveFileShare,
  useEnableFilePublicLink,
  useDisableFilePublicLink,
} from './use-file-sharing'
import type { FileRecord } from '../types'

const FILE_ADMIN_ROLES: readonly UserRole[] = ['OWNER', 'BD', 'BD_MANAGER', 'BD_INTERN']

export function useFileShareDialog(file: FileRecord | null, enabled: boolean) {
  const currentUserId = useAuthStore((s) => s.user?.id)
  const { data: users = [] } = useAllUsers<User>({ enabled })

  const { data: projectMemberIds } = useQuery({
    queryKey: ['projects', file?.projectId, 'members'],
    enabled: enabled && !!file?.projectId,
    retry: false,
    queryFn: async () =>
      (await api.get<{ data: ProjectMemberInfo[] }>(`/projects/${file?.projectId}/members`)).data
        .data,
    select: (members) => members.map((m) => m.userId),
  })

  const shareFile = useShareFile()
  const removeShare = useRemoveFileShare()
  const enablePublicLink = useEnableFilePublicLink()
  const disablePublicLink = useDisableFilePublicLink()

  const candidates: ShareCandidate[] = users.map((u) => ({
    id: u.id,
    firstName: u.firstName,
    lastName: u.lastName,
    avatarUrl: u.avatarUrl,
    email: u.email,
    status: u.status,
    ...implicitAccessFor(u, {
      noun: 'file',
      creatorId: file?.uploadedById,
      currentUserId,
      adminRoles: FILE_ADMIN_ROLES,
    }),
  }))

  const people: SharePerson[] = (file?.shares ?? []).map((s) => ({
    id: s.id,
    userId: s.userId,
    name: s.user ? `${s.user.firstName} ${s.user.lastName}` : 'Unknown',
    avatarUrl: s.user?.avatarUrl,
  }))

  function togglePublicLink(next: boolean) {
    if (!file) return
    if (next) enablePublicLink.mutate({ fileId: file.id })
    else disablePublicLink.mutate(file.id)
  }

  function setPassword(password: string) {
    if (!file) return
    enablePublicLink.mutate({ fileId: file.id, password })
  }

  return {
    candidates,
    people,
    onAdd: (userId: string) => {
      if (file) return shareFile.mutateAsync({ fileId: file.id, users: [{ userId }] })
    },
    onRemove: (userId: string) => {
      if (file) return removeShare.mutateAsync({ fileId: file.id, userId })
    },
    team:
      file?.projectId && file.project
        ? {
            name: file.project.name,
            memberIds: projectMemberIds,
            onShareAll: (userIds: string[]) =>
              shareFile.mutateAsync({
                fileId: file.id,
                users: userIds.map((userId) => ({ userId })),
              }),
          }
        : undefined,
    publicLink: {
      enabled: !!file?.isPublic,
      url: `${window.location.origin}/files/public/${file?.publicSlug ?? ''}`,
      onToggle: togglePublicLink,
      onSetPassword: setPassword,
    },
    pending:
      shareFile.isPending ||
      removeShare.isPending ||
      enablePublicLink.isPending ||
      disablePublicLink.isPending,
  }
}
