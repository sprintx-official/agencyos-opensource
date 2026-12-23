export type ViewKey =
  | 'accounts.list'
  | 'opportunities.list'
  | 'deliverables.list'
  | 'blockers.list'
  | 'tasks.list'
  | 'projects.deliverables'
  | 'hiring.candidates.list'
  | 'fiverr.revenue-orders'

export interface ColumnPreference {
  id: string
  visible: boolean
  width?: number
}

export interface ListViewConfig {
  version: 1
  columns: ColumnPreference[]
}
