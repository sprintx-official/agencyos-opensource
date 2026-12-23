import type { TaskFilterCondition } from '@agencyos/validation'

function parseList(value: string | null): string[] {
  if (!value) return []
  return value
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
}

let counter = 0
function nextId(): string {
  return `m${++counter}`
}

export function migrateLegacyTaskParams(params: URLSearchParams): {
  conditions: TaskFilterCondition[]
  consumedKeys: string[]
} {
  const conditions: TaskFilterCondition[] = []
  const consumed: string[] = []

  const assigned = parseList(params.get('assigned'))
  if (assigned.length > 0) {
    conditions.push({ id: nextId(), field: 'assignedToId', op: 'is_any_of', value: assigned })
    consumed.push('assigned')
  }

  const project = parseList(params.get('project'))
  if (project.length > 0) {
    conditions.push({ id: nextId(), field: 'projectId', op: 'is_any_of', value: project })
    consumed.push('project')
  }

  const priority = parseList(params.get('priority'))
  if (priority.length > 0) {
    conditions.push({ id: nextId(), field: 'priority', op: 'is_any_of', value: priority })
    consumed.push('priority')
  }

  return { conditions, consumedKeys: consumed }
}
