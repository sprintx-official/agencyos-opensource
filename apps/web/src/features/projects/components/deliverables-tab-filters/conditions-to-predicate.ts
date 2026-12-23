import type { DeliverableFilterCondition } from '@agencyos/validation'
import type { DeliverableInfo } from '@agencyos/types'

export function conditionsToPredicate(
  conditions: DeliverableFilterCondition[],
): (d: DeliverableInfo) => boolean {
  const arraySets: Partial<Record<string, Set<string>>> = {}
  const boolFlags: Partial<Record<string, boolean>> = {}
  for (const c of conditions) {
    if (c.op === 'is_any_of' && Array.isArray(c.value) && c.value.length > 0) {
      arraySets[c.field] = new Set(c.value)
    } else if (c.op === 'is_true') {
      boolFlags[c.field] = true
    } else if (c.op === 'is_false') {
      boolFlags[c.field] = false
    }
  }
  return (d) => {
    if (arraySets.status && !arraySets.status.has(d.status)) return false
    if (arraySets.assignee && (!d.assignedToId || !arraySets.assignee.has(d.assignedToId)))
      return false
    if (arraySets.billingType && !arraySets.billingType.has(d.billingType)) return false
    if (arraySets.orderType && !arraySets.orderType.has(d.orderType)) return false
    if (boolFlags.hasAssignee !== undefined) {
      const has = d.assignedToId != null
      if (has !== boolFlags.hasAssignee) return false
    }
    return true
  }
}
