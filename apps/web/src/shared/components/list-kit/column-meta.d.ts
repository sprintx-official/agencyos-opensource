import type { RowData } from '@tanstack/react-table'

declare module '@tanstack/react-table' {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars -- generics must match the declaration being merged
  interface ColumnMeta<TData extends RowData, TValue> {
    label?: string
    defaultVisible?: boolean
    defaultWidth?: number
    sortKey?: string
    pinned?: boolean
    align?: 'left' | 'right'
  }
}
