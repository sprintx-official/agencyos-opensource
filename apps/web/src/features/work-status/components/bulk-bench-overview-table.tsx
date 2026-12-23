import type { BulkBenchAction, BulkBenchPreview } from '@agencyos/types'
import { UserAvatar } from '@/shared/components/user-avatar'
import { roleLabel } from '@/shared/lib/constants'
import {
  buildBulkBenchTable,
  summarizeBulkBenchPerson,
  toggleBulkBenchCell,
  type BulkBenchSelection,
} from '../bulk-bench-state'
import { BulkBenchCell } from './bulk-bench-cell'
import { formatDuration } from './duration-fields'
import { usePolicy } from '@/shared/hooks/use-policy'
import { isoWeekdayOf } from '@agencyos/validation'

interface BulkBenchOverviewTableProps {
  action: BulkBenchAction
  preview: BulkBenchPreview
  selection: BulkBenchSelection
  onSelectionChange: (selection: BulkBenchSelection) => void
}

function dateHeading(date: string): { weekday: string; day: string } {
  const value = new Date(`${date}T00:00:00.000Z`)
  return {
    weekday: value.toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' }),
    day: value.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      timeZone: 'UTC',
    }),
  }
}

export function BulkBenchOverviewTable({
  action,
  preview,
  selection,
  onSelectionChange,
}: BulkBenchOverviewTableProps) {
  const { workingDays } = usePolicy()
  const table = buildBulkBenchTable(preview)

  if (table.rows.length === 0) {
    return (
      <div className="grid min-h-72 place-items-center rounded-xl border border-dashed border-border bg-surface/40 px-6 text-center">
        <div>
          <p className="text-sm font-medium text-ink">
            {action === 'APPROVE' ? 'No pending bench requests' : 'No bench dates available'}
          </p>
          <p className="mt-1 text-xs text-muted">Try another team, member, or reporting period.</p>
        </div>
      </div>
    )
  }

  return (
    <table className="w-full min-w-max border-collapse">
      <thead>
        <tr className="border-b border-border bg-surface text-[10px] font-semibold uppercase tracking-wide text-muted/70">
          <th className="sticky left-0 top-0 z-30 min-w-52 bg-surface px-4 py-2 text-left font-semibold">
            Person
          </th>
          {table.dates.map((date) => {
            const heading = dateHeading(date)
            return (
              <th
                key={date}
                className={`sticky top-0 z-20 min-w-28 border-l border-border/50 bg-surface px-2 py-2 text-center font-semibold ${
                  !workingDays.includes(isoWeekdayOf(date)) ? 'text-muted/40' : ''
                }`}
              >
                <span className="block">{heading.weekday}</span>
                <span className="block normal-case tracking-normal">{heading.day}</span>
              </th>
            )
          })}
          <th className="sticky top-0 z-20 min-w-28 border-l-2 border-border bg-surface px-2 py-2 text-center font-semibold">
            Selected
          </th>
        </tr>
      </thead>
      <tbody>
        {table.rows.map((person) => {
          const name = `${person.user.firstName} ${person.user.lastName}`.trim()
          const summary = summarizeBulkBenchPerson(person.user.id, selection, preview.rows)
          return (
            <tr key={person.user.id} className="border-b border-border/70 hover:bg-warm/20">
              <td className="sticky left-0 z-10 min-w-52 bg-white px-4 py-2">
                <div className="flex items-center gap-2.5">
                  <UserAvatar
                    name={name}
                    src={person.user.avatarUrl}
                    userId={person.user.id}
                    size="sm"
                  />
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-medium leading-tight text-ink">
                      {name}
                    </p>
                    <p className="text-[11px] leading-tight text-muted">
                      {roleLabel[person.user.role]}
                    </p>
                  </div>
                </div>
              </td>
              {person.cells.map((cell) => (
                <BulkBenchCell
                  key={cell.date}
                  action={action}
                  cell={cell}
                  personName={name}
                  selection={selection}
                  onToggle={() =>
                    onSelectionChange(toggleBulkBenchCell(selection, cell.rows, action))
                  }
                />
              ))}
              <td className="border-l-2 border-border bg-surface/70 p-1 align-top">
                <div className="min-h-14 rounded-md px-2 py-1.5">
                  <p className="text-[14px] font-semibold tabular-nums text-ink">
                    {formatDuration(summary.hours)}
                  </p>
                  <p className="mt-0.5 text-[10px] text-muted">
                    {summary.rows}{' '}
                    {action === 'APPROVE'
                      ? summary.rows === 1
                        ? 'request'
                        : 'requests'
                      : summary.rows === 1
                        ? 'day'
                        : 'days'}
                  </p>
                </div>
              </td>
            </tr>
          )
        })}
      </tbody>
    </table>
  )
}
