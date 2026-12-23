import type { UserRole } from '@prisma/client'
import type { BulkBenchAction, BulkBenchScope } from '@agencyos/types'

interface Actor {
  userId: string
  role: UserRole
}

interface TeamScope {
  teamLeadId: string
  memberIds: string[]
}

interface ResolveTargetInput {
  actor: Actor
  team?: TeamScope
  action: BulkBenchAction
  scope: BulkBenchScope
  userId?: string
}

function isPrivileged(role: UserRole): boolean {
  return role === 'OWNER' || role === 'HR'
}

export function resolveBulkTargetIds(input: ResolveTargetInput): string[] {
  if (input.action === 'DECLARE_SELF') return [input.actor.userId]
  if (!input.team) throw new Error('Team not found')
  if (!isPrivileged(input.actor.role) && input.team.teamLeadId !== input.actor.userId) {
    throw new Error('You cannot manage bench for this team')
  }

  const teamIds = [input.team.teamLeadId, ...input.team.memberIds]
  if (input.scope === 'MEMBER') {
    if (!input.userId || !teamIds.includes(input.userId)) {
      throw new Error('You cannot manage bench for this user')
    }
    if (
      input.action === 'ADD' &&
      !isPrivileged(input.actor.role) &&
      input.userId === input.actor.userId
    ) {
      throw new Error('Submit your own time as a bench declaration')
    }
    return [input.userId]
  }

  if (input.scope !== 'TEAM') throw new Error('Select a member or team')
  if (input.action === 'ADD' && !isPrivileged(input.actor.role)) {
    return teamIds.filter((userId) => userId !== input.actor.userId)
  }
  return teamIds
}

export function canReviewBenchRequest(input: {
  actor: Actor
  requesterId: string
  leadsRequester: boolean
}): boolean {
  if (input.actor.userId === input.requesterId) return false
  return isPrivileged(input.actor.role) || input.leadsRequester
}
