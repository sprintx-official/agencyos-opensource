import type { ReactNode } from 'react'
import { UserAvatar } from '@/shared/components/user-avatar'

export interface GridMember {
  id: string
  firstName: string
  lastName: string
  avatarUrl?: string | null
}

interface MemberDayGridProps {
  days: string[]
  members: GridMember[]
  renderCell: (memberId: string, day: string) => ReactNode
  renderFooterCell?: (day: string) => ReactNode
  footerLabel?: string
  emptyLabel?: string
}

function formatDayHeader(dateStr: string): string {
  const d = new Date(`${dateStr}T00:00:00.000Z`)
  const weekday = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d.getUTCDay()]
  return `${weekday} ${d.getUTCMonth() + 1}/${d.getUTCDate()}`
}

export function MemberDayGrid({
  days,
  members,
  renderCell,
  renderFooterCell,
  footerLabel = 'Total',
  emptyLabel = 'No team members',
}: MemberDayGridProps) {
  if (!members.length) {
    return <p className="text-sm text-muted py-6 text-center">{emptyLabel}</p>
  }

  return (
    <div className="overflow-auto max-h-[300px]">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-border">
            <th className="sticky top-0 z-10 bg-surface text-left px-4 py-2 text-xs font-medium text-muted uppercase tracking-wide">
              Member
            </th>
            {days.map((d) => (
              <th
                key={d}
                className="sticky top-0 z-10 bg-surface px-3 py-2 text-xs font-medium text-muted uppercase tracking-wide text-center"
              >
                {formatDayHeader(d)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {members.map((m) => (
            <tr key={m.id} className="border-t border-border hover:bg-warm/10">
              <td className="px-4 py-2">
                <div className="flex items-center gap-2">
                  <UserAvatar
                    name={`${m.firstName} ${m.lastName}`}
                    src={m.avatarUrl}
                    userId={m.id}
                    size="sm"
                  />
                  <span className="text-ink whitespace-nowrap">
                    {m.firstName} {m.lastName}
                  </span>
                </div>
              </td>
              {days.map((d) => (
                <td key={d} className="px-3 py-2">
                  {renderCell(m.id, d)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
        {renderFooterCell && (
          <tfoot>
            <tr className="border-t-2 border-border">
              <td className="sticky bottom-0 z-10 bg-surface px-4 py-2 text-xs font-medium text-muted uppercase tracking-wide">
                {footerLabel}
              </td>
              {days.map((d) => (
                <td key={d} className="sticky bottom-0 z-10 bg-surface px-3 py-2">
                  {renderFooterCell(d)}
                </td>
              ))}
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  )
}
