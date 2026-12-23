import type { TaskInfo, TeamInfo } from '@agencyos/types'
import type { TaskFilterCondition } from '@agencyos/validation'
import { formatHoursDuration } from '@/shared/lib/format'
import { conditionsToPredicate } from './filters/conditions-to-predicate'

export function formatHours(h: number): string {
  return formatHoursDuration(h)
}

export function dedupeTasksById(tasks: TaskInfo[]): TaskInfo[] {
  return Array.from(new Map(tasks.map((task) => [task.id, task])).values())
}

interface WorkspaceTaskFilter {
  teamsById: Map<string, TeamInfo>
  conditions: TaskFilterCondition[]
  inProject: boolean
  hideClosed: boolean
}

export function filterWorkspaceTasks(
  tasks: TaskInfo[],
  { teamsById, conditions, inProject, hideClosed }: WorkspaceTaskFilter,
): TaskInfo[] {
  const predicate = conditionsToPredicate(conditions, teamsById)
  const showCompletedProjects =
    inProject ||
    conditions.some(
      (c) => c.field === 'completedProjects' && Array.isArray(c.value) && c.value.includes('show'),
    )
  const filtersByStatus = conditions.some((c) => c.field === 'status')
  return tasks.filter(
    (t) =>
      predicate(t) &&
      (showCompletedProjects || t.project?.status !== 'COMPLETED') &&
      (!hideClosed || filtersByStatus || t.status !== 'DONE'),
  )
}

export function dueDateUrgency(dueDate: string | null): { className: string; label?: string } {
  if (!dueDate) return { className: 'text-muted' }
  const due = new Date(dueDate)
  const now = new Date()
  const diffMs = due.getTime() - now.getTime()
  const diffHours = diffMs / (1000 * 60 * 60)
  if (diffMs < 0) return { className: 'text-tag-red-text font-medium', label: 'overdue' }
  if (diffHours < 24) return { className: 'text-tag-amber-text font-medium', label: 'due soon' }
  return { className: 'text-muted' }
}

const FILE_TYPE_ICONS: Record<string, string> = {
  IMAGE: '🖼',
  DOCUMENT: '📄',
  VIDEO: '🎬',
  SPREADSHEET: '📊',
  DESIGN: '📐',
}

export function fileTypeIcon(type: string) {
  return FILE_TYPE_ICONS[type] || '📎'
}
