import type { OpportunityInfo } from '@agencyos/types'
import type { OpportunitiesFilter } from '../hooks/use-opportunity-filters'

function matchesAssignee(o: OpportunityInfo, assignee: string[], currentUserId?: string): boolean {
  return assignee.some((token) => {
    if (token === 'mine') return currentUserId != null && o.assignedToId === currentUserId
    if (token === 'unassigned') return o.assignedToId == null
    return o.assignedToId === token
  })
}

export function applyOpportunityFilters(
  rows: OpportunityInfo[],
  filter: OpportunitiesFilter,
  currentUserId?: string,
): OpportunityInfo[] {
  return rows.filter((o) => {
    if (filter.status?.length && !filter.status.includes(o.status)) return false
    if (filter.type?.length && !filter.type.includes(o.type)) return false
    if (filter.platform?.length && !(o.platform && filter.platform.includes(o.platform)))
      return false
    if (
      filter.subcategory?.length &&
      !(o.subcategory && filter.subcategory.includes(o.subcategory))
    )
      return false
    if (filter.assignee?.length && !matchesAssignee(o, filter.assignee, currentUserId)) return false
    if (filter.minBudget != null || filter.maxBudget != null) {
      const budget = o.budget != null ? Number(o.budget) : null
      if (budget == null || Number.isNaN(budget)) return false
      if (filter.minBudget != null && budget < filter.minBudget) return false
      if (filter.maxBudget != null && budget > filter.maxBudget) return false
    }
    return true
  })
}
