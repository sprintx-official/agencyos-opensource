import type { ShareLevel, VaultEnvironmentInfo } from '@agencyos/types'
import { ShareDialog, type RoleOption } from '@/shared/components/share-dialog'
import {
  useAddShare,
  useRemoveShare,
  useUpdateEnvironment,
  useUpdateShare,
  useVaultProject,
  useVaultProjectMemberIds,
  type VaultScope,
} from '../hooks/use-vault-environments'
import { useVaultShareCandidates } from '../hooks/use-vault-share-candidates'

const LEVELS: RoleOption[] = [
  { value: 'VIEWER', label: 'View' },
  { value: 'EDITOR', label: 'Edit' },
]

interface VaultShareDialogProps {
  scope: VaultScope
  env: VaultEnvironmentInfo
  onClose: () => void
}

export function VaultShareDialog({ scope, env, onClose }: VaultShareDialogProps) {
  const addShare = useAddShare(scope)
  const updateShare = useUpdateShare(scope)
  const removeShare = useRemoveShare(scope)
  const updateEnv = useUpdateEnvironment(scope)
  const candidates = useVaultShareCandidates(true, {
    noun: 'environment',
    creatorId: env.createdById,
  })

  const { data: project } = useVaultProject(scope.projectId)
  const { data: projectMemberIds } = useVaultProjectMemberIds(scope.projectId)

  return (
    <ShareDialog
      open
      onClose={onClose}
      title={`Share "${env.name}"`}
      subtitle="Only people listed below (plus Owners) can see this environment."
      levels={LEVELS}
      people={(env.shares ?? []).map((s) => ({
        id: s.id,
        userId: s.userId,
        name: `${s.user.firstName} ${s.user.lastName}`,
        avatarUrl: s.user.avatarUrl,
        level: s.level,
      }))}
      candidates={candidates}
      onAdd={(userId, level) =>
        addShare.mutateAsync({ envId: env.id, userId, level: (level ?? 'VIEWER') as ShareLevel })
      }
      onUpdateLevel={(userId, level) =>
        updateShare.mutate({ envId: env.id, userId, level: level as ShareLevel })
      }
      onRemove={(userId) => removeShare.mutateAsync({ envId: env.id, userId })}
      pending={addShare.isPending || removeShare.isPending}
      team={
        scope.projectId
          ? {
              name: project?.name ?? 'Project',
              memberIds: projectMemberIds,
              level: 'VIEWER',
              shared: env.shareWithAllMembers,
              sharedAccessLabel: 'View access through the project',
              onToggleShared: (next) =>
                updateEnv.mutateAsync({ id: env.id, shareWithAllMembers: next }),
            }
          : undefined
      }
    />
  )
}
