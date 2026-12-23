import type { User } from '@agencyos/types'

export type AccountFieldUpdate = (id: string, data: Record<string, unknown>) => Promise<void>

export interface ColumnContext {
  onFieldUpdate: AccountFieldUpdate
  onPeek: (id: string) => void
  getBdUsers: () => User[]
}

export interface AccountColumnMeta {
  label: string
  defaultVisible: boolean
  defaultWidth: number
  sortKey?: string
}

export const ACCOUNT_COLUMN_DEFAULT_ORDER: string[] = [
  'name',
  'direction',
  'source',
  'reach',
  'lastTouch',
  'nextStep',
  'owner',
  'status',
  'email',
  'phone',
  'country',
  'platforms',
  'salesChannel',
  'estimatedValue',
  'tags',
  'lostReason',
  'lostNote',
  'totalRevenue',
  'activeProjects',
  'lastContactDate',
  'contactedAt',
  'createdAt',
  'updatedAt',
  'createdBy',
]
