import { roleLabel } from '@/shared/lib/constants'
import type { UserRole } from '@agencyos/types'
import type { ShareCandidate } from './share-dialog-types'

interface ImplicitAccessOptions {
  noun: string
  creatorId?: string | null
  currentUserId?: string
  adminRoles?: readonly UserRole[]
}

export function implicitAccessFor(
  user: { id: string; role: UserRole },
  { noun, creatorId, currentUserId, adminRoles = ['OWNER'] }: ImplicitAccessOptions,
): Pick<ShareCandidate, 'badge' | 'implicitAccess' | 'accessLabel' | 'implicitRank'> {
  const isSelf = user.id === currentUserId
  if (creatorId && user.id === creatorId) {
    return {
      badge: isSelf ? 'You' : 'Creator',
      implicitAccess: `Created this ${noun}`,
      accessLabel: 'Full access',
      implicitRank: 0,
    }
  }
  if (adminRoles.includes(user.role)) {
    return {
      badge: isSelf ? 'You' : roleLabel[user.role],
      implicitAccess: `${roleLabel[user.role]} · can access every ${noun}`,
      accessLabel: 'Full access',
      implicitRank: 1,
    }
  }
  return {}
}
