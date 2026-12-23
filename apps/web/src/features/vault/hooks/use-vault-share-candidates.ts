import { useAllUsers } from '@/shared/hooks/use-all-users'
import { useAuthStore } from '@/shared/lib/auth'
import type { User } from '@agencyos/types'
import { implicitAccessFor, type ShareCandidate } from '@/shared/components/share-dialog'

export function useVaultShareCandidates(
  enabled: boolean,
  { noun, creatorId }: { noun: string; creatorId?: string | null },
): ShareCandidate[] {
  const currentUserId = useAuthStore((s) => s.user?.id)
  const { data: users = [] } = useAllUsers<User>({ enabled, staleTime: 5 * 60_000 })

  return users.map((u) => ({
    id: u.id,
    firstName: u.firstName,
    lastName: u.lastName,
    avatarUrl: u.avatarUrl,
    email: u.email,
    status: u.status,
    ...implicitAccessFor(u, { noun, creatorId, currentUserId }),
  }))
}
