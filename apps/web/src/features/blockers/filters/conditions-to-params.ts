import type { BlockerFilterCondition } from '@agencyos/validation'

export function conditionsToParams(conditions: BlockerFilterCondition[]): Record<string, string> {
  const params: Record<string, string> = {}
  for (const c of conditions) {
    if (c.op !== 'is' || typeof c.value !== 'string' || c.value === '') continue
    if (c.field === 'assignedToId' && c.value.startsWith('team:')) {
      params.assignedToTeamId = c.value.slice('team:'.length)
    } else {
      params[c.field] = c.value
    }
  }
  return params
}
