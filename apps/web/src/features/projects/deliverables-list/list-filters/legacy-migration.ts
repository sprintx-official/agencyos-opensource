import type { DeliverableFilterCondition } from '@agencyos/validation'

const UNASSIGNED = 'unassigned'

let counter = 0
function nextId(): string {
  return `m${++counter}`
}

export function migrateLegacyDeliverableParams(params: URLSearchParams): {
  conditions: DeliverableFilterCondition[]
  consumedKeys: string[]
} {
  const conditions: DeliverableFilterCondition[] = []
  const consumed: string[] = []

  const status = (params.get('status') || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
  if (status.length > 0) {
    conditions.push({ id: nextId(), field: 'status', op: 'is_any_of', value: status })
    consumed.push('status')
  }

  const project = params.get('project')
  if (project) {
    conditions.push({ id: nextId(), field: 'project', op: 'is_any_of', value: [project] })
    consumed.push('project')
  }

  const assignee = params.get('assignee')
  if (assignee === UNASSIGNED) {
    conditions.push({ id: nextId(), field: 'assignee', op: 'is_empty' })
    consumed.push('assignee')
  } else if (assignee) {
    conditions.push({ id: nextId(), field: 'assignee', op: 'is_any_of', value: [assignee] })
    consumed.push('assignee')
  }

  return { conditions, consumedKeys: consumed }
}
