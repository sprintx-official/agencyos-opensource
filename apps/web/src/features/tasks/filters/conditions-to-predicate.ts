import type { TaskFilterCondition } from '@agencyos/validation'
import type { TeamInfo } from '@agencyos/types'
import type { TaskInfo } from '../types'

export function conditionsToPredicate(
  conditions: TaskFilterCondition[],
  teamsById?: Map<string, TeamInfo>,
): (task: TaskInfo) => boolean {
  const sets: Partial<Record<TaskFilterCondition['field'], Set<string>>> = {}
  for (const c of conditions) {
    if (c.op !== 'is_any_of' || !Array.isArray(c.value) || c.value.length === 0) continue
    if (c.field === 'assignedToId') {
      sets.assignedToId = new Set(expandAssigneeValues(c.value, teamsById))
    } else {
      sets[c.field] = new Set(c.value)
    }
  }
  return (task: TaskInfo) => {
    const assigneeSet = sets.assignedToId
    if (assigneeSet && (!task.assignedToId || !assigneeSet.has(task.assignedToId))) return false
    const projectSet = sets.projectId
    if (projectSet && (!task.projectId || !projectSet.has(task.projectId))) return false
    const prioritySet = sets.priority
    if (prioritySet && !prioritySet.has(task.priority)) return false
    const typeSet = sets.type
    if (typeSet && !typeSet.has(task.type)) return false
    const statusSet = sets.status
    if (statusSet && !statusSet.has(task.status)) return false
    return true
  }
}

// Assignee filter values may be plain user IDs or team selections encoded as
// `team:<id>`; teams expand to their lead + members at filter time.
function expandAssigneeValues(values: string[], teamsById?: Map<string, TeamInfo>): string[] {
  const out: string[] = []
  for (const v of values) {
    if (v.startsWith('team:')) {
      const team = teamsById?.get(v.slice('team:'.length))
      if (team) out.push(team.teamLead.id, ...team.members.map((m) => m.id))
    } else {
      out.push(v)
    }
  }
  return out
}
