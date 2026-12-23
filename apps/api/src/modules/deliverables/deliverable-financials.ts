import { SALES_ROLES } from '@agencyos/types'

export const FINANCIAL_FIELDS = [
  'budget',
  'hourlyRate',
  'tip',
  'salesChannelId',
  'platformOrderId',
  'bookingMonth',
  'orderAcceptedOn',
  'actualDeliveredOn',
]

export const ROLES_WITH_FINANCIALS = new Set<string>(SALES_ROLES)

export function stripDeliverableFinancials<T extends object>(
  deliverable: T,
  includeFinancials: boolean,
) {
  if (includeFinancials) return deliverable
  const result = { ...deliverable } as Record<string, unknown>
  for (const f of FINANCIAL_FIELDS) delete result[f]
  return result
}

export function stripListFinancials<T extends object>(
  deliverables: T[],
  includeFinancials: boolean,
) {
  if (includeFinancials) return deliverables
  return deliverables.map((d) => stripDeliverableFinancials(d, includeFinancials))
}
