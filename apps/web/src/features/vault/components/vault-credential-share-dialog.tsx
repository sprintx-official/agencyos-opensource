import { useMemo } from 'react'
import type { CredentialInfo, ShareLevel } from '@agencyos/types'
import { ShareDialog, type RoleOption } from '@/shared/components/share-dialog'
import {
  useAddCredentialShare,
  useRemoveCredentialShare,
  useSetCredentialRestricted,
  useUpdateCredentialShare,
} from '../hooks/use-vault-credentials'
import type { VaultScope } from '../hooks/use-vault-environments'
import { useVaultShareCandidates } from '../hooks/use-vault-share-candidates'

const LEVELS: RoleOption[] = [
  { value: 'VIEWER', label: 'View' },
  { value: 'EDITOR', label: 'Edit' },
]

interface VaultCredentialShareDialogProps {
  scope: VaultScope
  credential: CredentialInfo
  onClose: () => void
}

export function VaultCredentialShareDialog({
  scope,
  credential,
  onClose,
}: VaultCredentialShareDialogProps) {
  const addShare = useAddCredentialShare(scope)
  const updateShare = useUpdateCredentialShare(scope)
  const removeShare = useRemoveCredentialShare(scope)
  const setRestricted = useSetCredentialRestricted(scope)
  const candidates = useVaultShareCandidates(true, {
    noun: 'credential',
    creatorId: credential.createdById,
  })

  const shares = useMemo(() => credential.shares ?? [], [credential.shares])

  return (
    <ShareDialog
      open
      onClose={onClose}
      title={`Share "${credential.label}"`}
      subtitle="Control who can see this single item."
      levels={LEVELS}
      people={shares.map((s) => ({
        id: s.id,
        userId: s.userId,
        name: `${s.user.firstName} ${s.user.lastName}`,
        avatarUrl: s.user.avatarUrl,
        level: s.level,
      }))}
      candidates={candidates}
      onAdd={(userId, level) =>
        addShare.mutateAsync({
          credentialId: credential.id,
          userId,
          level: (level ?? 'VIEWER') as ShareLevel,
        })
      }
      onUpdateLevel={(userId, level) =>
        updateShare.mutate({ credentialId: credential.id, userId, level: level as ShareLevel })
      }
      onRemove={(userId) => removeShare.mutateAsync({ credentialId: credential.id, userId })}
      pending={addShare.isPending || removeShare.isPending}
      topContent={
        <div className="flex items-center justify-between gap-3 rounded-lg border border-border p-3">
          <div>
            <p className="text-sm text-ink">Restrict to people listed here</p>
            <p className="mt-0.5 text-xs text-muted">
              {credential.restricted
                ? 'Environment access is ignored — only people below can see this.'
                : 'Anyone with access to the environment can also see this item.'}
            </p>
          </div>
          <button
            data-manage="projects"
            onClick={() =>
              setRestricted.mutate({ id: credential.id, restricted: !credential.restricted })
            }
            disabled={setRestricted.isPending}
            aria-label="Toggle restricted"
            className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors disabled:opacity-50 ${
              credential.restricted ? 'bg-accent' : 'bg-gray-200'
            }`}
          >
            <span
              className={`inline-block h-3.5 w-3.5 rounded-full bg-white shadow transition-transform ${
                credential.restricted ? 'translate-x-4' : 'translate-x-0.5'
              }`}
            />
          </button>
        </div>
      }
    />
  )
}
