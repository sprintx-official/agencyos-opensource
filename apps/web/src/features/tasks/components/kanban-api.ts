import type { TaskFilterCondition } from '@agencyos/validation'
import type { TeamInfo } from '@agencyos/types'
import type { TaskInfo } from '../types'
import type { TaskSort } from './task-table/sort-tasks'

const KANBAN_PAGE_SIZE = 30
const NO_MATCH_ASSIGNEE_ID = '__task_me_mode_no_match__'

interface KanbanColumnPayload {
  tasks: TaskInfo[]
  pagination: {
    offset: number
    limit: number
    total: number
    hasMore: boolean
    nextOffset: number
  }
}

export type KanbanResponse = { data: Record<string, KanbanColumnPayload> }

interface KanbanFilterParams {
  assignedToIds: string[]
  accountId?: string
  projectIds: string[]
  priorities: string[]
  statuses: string[]
  showCompletedProjects: boolean
}

function conditionValues(
  conditions: TaskFilterCondition[],
  field: TaskFilterCondition['field'],
): string[] {
  const values: string[] = []
  for (const condition of conditions) {
    if (
      condition.field !== field ||
      condition.op !== 'is_any_of' ||
      !Array.isArray(condition.value)
    ) {
      continue
    }
    values.push(...condition.value.filter((value): value is string => typeof value === 'string'))
  }
  return values
}

export function hasTeamAssigneeFilter(conditions: TaskFilterCondition[]) {
  return conditionValues(conditions, 'assignedToId').some((value) => value.startsWith('team:'))
}

export function buildKanbanFilters(
  conditions: TaskFilterCondition[],
  projectId: string | undefined,
  teamsById: Map<string, TeamInfo>,
  accountId?: string,
): KanbanFilterParams {
  const assignedToIds = conditionValues(conditions, 'assignedToId').flatMap((value) => {
    if (!value.startsWith('team:')) return [value]
    const team = teamsById.get(value.slice('team:'.length))
    return team ? [team.teamLead.id, ...team.members.map((member) => member.id)] : []
  })

  return {
    assignedToIds,
    accountId,
    projectIds: projectId ? [projectId] : conditionValues(conditions, 'projectId'),
    priorities: conditionValues(conditions, 'priority'),
    statuses: conditionValues(conditions, 'status'),
    showCompletedProjects: conditionValues(conditions, 'completedProjects').includes('show'),
  }
}

export function applyMeModeFilter(
  filters: KanbanFilterParams,
  currentUserId: string | undefined,
  meMode: boolean,
): KanbanFilterParams {
  if (!meMode || !currentUserId) return filters
  if (filters.assignedToIds.length > 0 && !filters.assignedToIds.includes(currentUserId)) {
    return { ...filters, assignedToIds: [NO_MATCH_ASSIGNEE_ID] }
  }
  return { ...filters, assignedToIds: [currentUserId] }
}

export function buildKanbanParams(
  filters: KanbanFilterParams,
  search: string,
  sort: TaskSort,
  options?: { columns?: string[]; offset?: number },
) {
  const params = new URLSearchParams()
  params.set('limit', String(KANBAN_PAGE_SIZE))
  params.set('sortBy', sort.by)
  params.set('sortOrder', sort.order)
  if (options?.offset) params.set('offset', String(options.offset))
  if (options?.columns?.length) params.set('columns', options.columns.join(','))
  if (search) params.set('search', search)
  if (filters.assignedToIds.length) params.set('assignedToIds', filters.assignedToIds.join(','))
  if (filters.accountId) params.set('accountId', filters.accountId)
  if (filters.projectIds.length) params.set('projectIds', filters.projectIds.join(','))
  if (filters.priorities.length) params.set('priorities', filters.priorities.join(','))
  if (filters.statuses.length) params.set('statuses', filters.statuses.join(','))
  if (filters.showCompletedProjects) params.set('showCompletedProjects', 'true')
  return params
}
