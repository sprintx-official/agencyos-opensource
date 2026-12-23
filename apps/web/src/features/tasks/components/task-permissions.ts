import { isBdEquivalent, type AuthUser } from '@agencyos/types'
import type { TaskInfo } from '../types'

export function canDeleteTaskFor(
  task: TaskInfo,
  user: AuthUser | null,
  readOnly: boolean,
  ledMemberIds: Set<string>,
) {
  if (readOnly || !user) return false
  return (
    user.role === 'OWNER' ||
    isBdEquivalent(user.role) ||
    task.assignedById === user.id ||
    ledMemberIds.has(task.assignedToId)
  )
}

export function canTrackTaskTimeFor(task: TaskInfo, user: AuthUser | null) {
  if (!user) return false
  if (user.role !== 'BUILDER') return true
  return !!task.projectId && !!task.deliverableId
}

export function canManageTaskTimeEntryUser(
  user: AuthUser | null,
  targetUserId: string,
  ledMemberIds: Set<string>,
) {
  if (!user) return false
  return (
    user.role === 'OWNER' ||
    user.role === 'HR' ||
    ledMemberIds.has(targetUserId) ||
    (ledMemberIds.size > 0 && targetUserId === user.id)
  )
}

export function isTaskRowEditableFor(_task: TaskInfo, user: AuthUser | null, readOnly: boolean) {
  return !readOnly && !!user && user.role !== 'CLIENT'
}
