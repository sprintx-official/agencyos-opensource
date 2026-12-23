import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import type { ChatMemberAccess, ProjectMemberRole, User } from '@agencyos/types'
import { extractErrorMessage } from '@/shared/lib/api'
import { useAllUsers } from '@/shared/hooks/use-all-users'
import { useAuthStore } from '@/shared/lib/auth'
import { ShareDialog, type RoleOption } from '@/shared/components/share-dialog'
import {
  useAddProjectMember,
  useProjectChatAccess,
  useProjectMembers,
  useRemoveProjectMember,
  useUpdateProjectMemberRole,
} from '../../api/members'

const LEVELS: RoleOption[] = [
  { value: 'LEAD_BUILDER', label: 'Lead Builder' },
  { value: 'SUPPORTING_BUILDER', label: 'Supporting Builder' },
  { value: 'BD', label: 'BD' },
  { value: 'OBSERVER', label: 'Observer' },
]

const SYSTEM_USER_EMAIL_SUFFIX = '@system.agencyos'

const IMPLICIT_ACCESS: Record<
  Exclude<ChatMemberAccess, 'member'>,
  { label: string; reason: string; rank: number }
> = {
  owner: { label: 'Owner', reason: 'Owners have access to every project', rank: 0 },
  creator: { label: 'Creator', reason: 'Created this project', rank: 1 },
  account: { label: 'Account team', reason: "Assigned to this project's account", rank: 2 },
}

interface ProjectMembersDialogProps {
  open: boolean
  projectId: string
  readOnly?: boolean
  onClose: () => void
}

export function ProjectMembersDialog({
  open,
  projectId,
  readOnly,
  onClose,
}: ProjectMembersDialogProps) {
  const queryClient = useQueryClient()
  const currentUserId = useAuthStore((s) => s.user?.id)

  const { data: members = [], isLoading } = useProjectMembers(projectId, open)
  const { data: chatAccess = [] } = useProjectChatAccess(projectId, open)
  const { data: users = [] } = useAllUsers<User>({ enabled: open })

  const addMember = useAddProjectMember(projectId, {
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['projects', projectId] })
      queryClient.invalidateQueries({ queryKey: ['projects', projectId, 'members'] })
      void queryClient.invalidateQueries({ queryKey: ['chat-members'] })
    },
    onError: (err) => toast.error(extractErrorMessage(err, 'Failed to add member')),
  })

  const updateRole = useUpdateProjectMemberRole(projectId, {
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['projects', projectId] })
      queryClient.invalidateQueries({ queryKey: ['projects', projectId, 'members'] })
    },
    onError: (err) => toast.error(extractErrorMessage(err, 'Failed to change role')),
  })

  const removeMember = useRemoveProjectMember(projectId, {
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['projects', projectId] })
      queryClient.invalidateQueries({ queryKey: ['projects', projectId, 'members'] })
      void queryClient.invalidateQueries({ queryKey: ['chat-members'] })
    },
    onError: () => toast.error('Failed to remove member'),
  })

  const implicitByUserId = new Map(
    chatAccess.flatMap((entry) =>
      entry.access === 'member' ? [] : [[entry.userId, IMPLICIT_ACCESS[entry.access]] as const],
    ),
  )

  const candidates = users
    .filter(
      (u) =>
        u.status === 'ACTIVE' &&
        u.role !== 'CLIENT' &&
        !u.email?.endsWith(SYSTEM_USER_EMAIL_SUFFIX),
    )
    .map((u) => {
      const implicit = implicitByUserId.get(u.id)
      return {
        id: u.id,
        firstName: u.firstName,
        lastName: u.lastName,
        avatarUrl: u.avatarUrl,
        email: u.email,
        status: u.status,
        badge: implicit?.label,
        implicitAccess: implicit?.reason,
        implicitRank: implicit?.rank,
      }
    })

  if (!open) return null

  return (
    <ShareDialog
      open={open}
      onClose={onClose}
      title="Project members"
      subtitle="People with access to this project"
      levels={LEVELS}
      people={members.map((m) => ({
        id: m.id,
        userId: m.userId,
        name: m.user ? `${m.user.firstName} ${m.user.lastName}` : 'Unknown',
        avatarUrl: m.user?.avatarUrl,
        level: m.role,
        locked: m.userId === currentUserId,
      }))}
      candidates={candidates}
      defaultLevel="SUPPORTING_BUILDER"
      readOnly={readOnly}
      loading={isLoading}
      onAdd={(userId, role) =>
        addMember.mutateAsync({
          userId,
          role: (role ?? 'SUPPORTING_BUILDER') as ProjectMemberRole,
        })
      }
      onUpdateLevel={(userId, role) => {
        const member = members.find((m) => m.userId === userId)
        if (member) updateRole.mutate({ memberId: member.id, role: role as ProjectMemberRole })
      }}
      onRemove={(userId) => {
        const member = members.find((m) => m.userId === userId)
        return member ? removeMember.mutateAsync(member.id) : undefined
      }}
      pending={addMember.isPending || removeMember.isPending}
    />
  )
}
