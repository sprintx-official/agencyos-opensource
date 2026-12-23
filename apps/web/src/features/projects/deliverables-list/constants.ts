import { deliverableStatusColors } from '@/shared/lib/constants'
import type { SelectOption } from './select-cells'

const DELIVERABLE_STATUSES = [
  'PENDING',
  'IN_PROGRESS',
  'IN_REVIEW',
  'COMPLETED',
  'ON_HOLD',
  'CANCELLED',
] as const

export const STATUS_OPTIONS: SelectOption[] = DELIVERABLE_STATUSES.map((s) => {
  const c = deliverableStatusColors[s]
  return { value: s, label: c?.label ?? s, badgeBg: c?.bg, badgeText: c?.text }
})

export const BILLING_TYPE_OPTIONS: SelectOption[] = [
  { value: 'FIXED', label: 'Fixed' },
  { value: 'HOURLY', label: 'Hourly' },
]

export const ORDER_TYPE_OPTIONS: SelectOption[] = [
  { value: 'NEW', label: 'New' },
  { value: 'REPEAT', label: 'Repeat' },
  { value: 'RETAINER', label: 'Retainer' },
]
