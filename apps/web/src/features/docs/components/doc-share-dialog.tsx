import type { DocInfo } from '@agencyos/types'
import { useAuthStore } from '@/shared/lib/auth'
import { ShareDialog, implicitAccessFor, type RoleOption } from '@/shared/components/share-dialog'
import {
  useShareDoc,
  useUpdateDocShare,
  useRemoveDocShare,
  useEnablePublicLink,
  useDisablePublicLink,
} from '../hooks/use-doc-sharing'
import { useDocUsers, useProjectMemberIds } from '../hooks/use-doc-lookups'

const LEVELS: RoleOption[] = [
  { value: 'VIEW', label: 'View' },
  { value: 'EDIT', label: 'Edit' },
]

interface DocShareDialogProps {
  doc: DocInfo
  onClose: () => void
}

export function DocShareDialog({ doc, onClose }: DocShareDialogProps) {
  const currentUserId = useAuthStore((s) => s.user?.id)
  const { data: users = [] } = useDocUsers(true, 5 * 60_000)
  const { data: projectMemberIds } = useProjectMemberIds(doc.projectId)

  const shareDoc = useShareDoc()
  const updateShare = useUpdateDocShare()
  const removeShare = useRemoveDocShare()
  const enablePublicLink = useEnablePublicLink()
  const disablePublicLink = useDisablePublicLink()

  const candidates = users.map((u) => ({
    id: u.id,
    firstName: u.firstName,
    lastName: u.lastName,
    avatarUrl: u.avatarUrl,
    email: u.email,
    status: u.status,
    ...implicitAccessFor(u, { noun: 'doc', creatorId: doc.createdById, currentUserId }),
  }))

  return (
    <ShareDialog
      open
      onClose={onClose}
      title={`Share "${doc.title}"`}
      levels={LEVELS}
      people={(doc.shares ?? []).map((s) => ({
        id: s.id,
        userId: s.userId,
        name: s.user ? `${s.user.firstName} ${s.user.lastName}` : 'Unknown',
        avatarUrl: s.user?.avatarUrl,
        level: s.permission,
      }))}
      candidates={candidates}
      onAdd={(userId, level) =>
        shareDoc.mutateAsync({
          docId: doc.id,
          users: [{ userId, permission: (level ?? 'VIEW') as 'VIEW' | 'EDIT' }],
        })
      }
      onUpdateLevel={(userId, level) =>
        updateShare.mutate({ docId: doc.id, userId, permission: level as 'VIEW' | 'EDIT' })
      }
      onRemove={(userId) => removeShare.mutateAsync({ docId: doc.id, userId })}
      pending={shareDoc.isPending || updateShare.isPending || removeShare.isPending}
      team={
        doc.project
          ? {
              name: doc.project.name,
              memberIds: projectMemberIds,
              level: 'EDIT',
              onShareAll: (userIds) =>
                shareDoc.mutateAsync({
                  docId: doc.id,
                  users: userIds.map((userId) => ({ userId, permission: 'EDIT' as const })),
                }),
            }
          : undefined
      }
      publicLink={{
        enabled: doc.isPublic,
        url: `${window.location.origin}/docs/public/${doc.publicSlug ?? ''}`,
        onToggle: (next) => {
          if (next) enablePublicLink.mutate({ docId: doc.id })
          else disablePublicLink.mutate(doc.id)
        },
        onSetPassword: (password) => enablePublicLink.mutate({ docId: doc.id, password }),
      }}
    />
  )
}
