export interface DeliverableColumnMeta {
  label: string
  defaultVisible: boolean
  defaultWidth: number
  sortKey?: string
}

export const DELIVERABLE_COLUMN_DEFAULT_ORDER: string[] = [
  'project',
  'name',
  'status',
  'assignee',
  'internalDeadline',
  'realDeadline',
  'budget',
  'budgetUsed',
  'orderType',
  'account',
  'description',
  'billingType',
  'hourlyRate',
  'budgetHours',
  'tip',
  'startDate',
  'endDate',
  'orderAcceptedOn',
  'actualDeliveredOn',
  'bookingMonth',
  'platformOrderId',
  'salesChannel',
  'revisionCount',
  'order',
  'createdAt',
  'updatedAt',
]
