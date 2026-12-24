import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import type { Account } from '@agencyos/types'
import { useAddAssignments, useAllUsers, useRemoveAssignment } from '@/features/accounts/api'
import { useAuthStore } from '@/shared/lib/auth'
import { ShareDialog, implicitAccessFor } from '@/shared/components/share-dialog'

interface AccountTeamDialogProps {
  account: Account
  onClose: () => void
}

export function AccountTeamDialog({ account, onClose }: AccountTeamDialogProps) {
  const queryClient = useQueryClient()
  const currentUserId = useAuthStore((s) => s.user?.id)

  const { data: users = [], isLoading } = useAllUsers()

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['accounts', account.id] })

  const addMutation = useAddAssignments(account.id, {
    onSettled: invalidate,
    onError: () => toast.error('Failed to assign user'),
  })

  const removeMutation = useRemoveAssignment(account.id, {
    onSettled: invalidate,
    onError: () => toast.error('Failed to remove member'),
  })

  const assignments = (account.assignments ?? []).filter((a) => a.user.id !== account.createdById)
  const candidates = users
    .filter(
      (u) =>
        u.status === 'ACTIVE' &&
        u.role !== 'CLIENT' &&
        // A custom role is stored as a builder; only one with Accounts can be assigned.
        (u.accessRole ? !!u.accessRole.modules?.accounts : u.role !== 'BUILDER'),
    )
    .map((u) => ({
      id: u.id,
      firstName: u.firstName,
      lastName: u.lastName,
      avatarUrl: u.avatarUrl,
      email: u.email,
      status: u.status,
      ...implicitAccessFor(u, {
        noun: 'account',
        creatorId: account.createdById,
        currentUserId,
        adminRoles: ['OWNER', 'BD_MANAGER'],
      }),
    }))
  const bdIds = candidates
    .filter((c) => !c.implicitAccess && users.find((u) => u.id === c.id)?.role === 'BD')
    .map((c) => c.id)

  return (
    <ShareDialog
      open
      onClose={onClose}
      title={`Share "${account.name}"`}
      subtitle="Assigned people can see and work on this account."
      loading={isLoading}
      people={assignments.map((a) => ({
        id: a.id,
        userId: a.user.id,
        name: `${a.user.firstName} ${a.user.lastName}`,
        avatarUrl: a.user.avatarUrl,
      }))}
      candidates={candidates}
      onAdd={(userId) => addMutation.mutateAsync([userId])}
      onRemove={(userId) => removeMutation.mutateAsync(userId)}
      pending={addMutation.isPending || removeMutation.isPending}
      team={
        bdIds.length > 0
          ? {
              name: 'Business Development',
              badge: 'All BDs',
              memberIds: bdIds,
              onShareAll: (userIds) => addMutation.mutateAsync(userIds),
            }
          : undefined
      }
    />
  )
}
