import type { Table } from '@tanstack/react-table'
import { CELL_BORDER } from './data-table-gutter'
import type { DataTableColumnGroup } from './data-table-types'

interface Segment {
  key: string
  label: string | null
  width: number
}

function buildSegments<T>(table: Table<T>, groups: DataTableColumnGroup[]): Segment[] {
  const groupOf = new Map<string, DataTableColumnGroup>()
  for (const group of groups) {
    for (const id of group.columnIds) groupOf.set(id, group)
  }

  const segments: Segment[] = []
  for (const column of table.getVisibleLeafColumns()) {
    const group = groupOf.get(column.id)
    const key = group ? group.id : `spacer-${column.id}`
    const last = segments.at(-1)
    if (last && last.key === key && group) {
      last.width += column.getSize()
      continue
    }
    segments.push({ key, label: group ? group.label : null, width: column.getSize() })
  }
  return segments
}

export function DataTableGroupRow<T>({
  table,
  groups,
  rowPaddingX,
  gutterWidth,
}: {
  table: Table<T>
  groups: DataTableColumnGroup[]
  rowPaddingX: number
  gutterWidth: number
}) {
  const segments = buildSegments(table, groups)

  return (
    <div
      data-group-row
      className="sticky top-0 z-20 flex items-stretch border-b border-border bg-surface"
      style={{ paddingLeft: rowPaddingX, paddingRight: rowPaddingX }}
    >
      {gutterWidth > 0 && (
        <div
          className={`sticky left-0 z-20 shrink-0 bg-surface ${CELL_BORDER}`}
          style={{ width: gutterWidth }}
        />
      )}
      {segments.map((segment) =>
        segment.label ? (
          <div
            key={segment.key}
            className={`flex items-center px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted ${CELL_BORDER}`}
            style={{ width: segment.width, flexShrink: 0 }}
          >
            <span className="truncate">{segment.label}</span>
          </div>
        ) : (
          <div
            key={segment.key}
            data-group-spacer
            className={CELL_BORDER}
            style={{ width: segment.width, flexShrink: 0 }}
          />
        ),
      )}
    </div>
  )
}
