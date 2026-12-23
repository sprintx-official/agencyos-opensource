import type { User } from '@agencyos/types'

export type OpportunityFieldUpdate = (id: string, data: Record<string, unknown>) => Promise<void>

type OpportunityStatusUpdate = (id: string, status: string) => void

export interface AccountOption {
  id: string
  name: string
}

export interface ColumnContext {
  onFieldUpdate: OpportunityFieldUpdate
  onStatusChange: OpportunityStatusUpdate
  getBdUsers: () => User[]
  getAccounts: () => AccountOption[]
}

export interface OpportunityColumnMeta {
  label: string
  defaultVisible: boolean
  defaultWidth: number
  sortKey?: string
}

export const OPPORTUNITY_COLUMN_DEFAULT_ORDER: string[] = [
  'title',
  'status',
  'type',
  'platform',
  'budget',
  'assignee',
  'account',
  'subcategory',
  'postedAt',
  'createdAt',
  'source',
]
