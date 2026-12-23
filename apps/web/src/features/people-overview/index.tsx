import { useMemo, useState } from 'react'
import type { UserRole } from '@agencyos/types'
import { getMonday } from '@/shared/lib/utils'
import { usePeopleOverview } from './api'
import { weekEndOf } from './lib/week'
import { WeekPicker } from './components/week-picker'
import { RoleFilter, type RoleFilterValue } from './components/role-filter'
import { Legend } from './components/legend'
import { OverviewTable } from './components/overview-table'
import { DayDetailDrawer } from './components/day-detail-drawer'

interface Props {
  title?: string
  emptyLabel?: string
}

export function PeopleOverviewPanel({
  title = 'People overview',
  emptyLabel = 'No people to show.',
}: Props = {}) {
  const [weekStart, setWeekStart] = useState(() => getMonday(new Date()))
  const [role, setRole] = useState<RoleFilterValue>('ALL')
  const [openDay, setOpenDay] = useState<{ userId: string; date: string } | null>(null)

  const to = useMemo(() => weekEndOf(weekStart), [weekStart])
  const { data, isLoading, isError } = usePeopleOverview(weekStart, to)

  const rows = useMemo(() => data?.rows ?? [], [data])
  const rolesPresent = useMemo(() => {
    const seen = new Set<UserRole>()
    for (const r of rows) seen.add(r.user.role)
    return Array.from(seen)
  }, [rows])
  const counts = useMemo(() => {
    const c: Record<string, number> = { ALL: rows.length }
    for (const r of rows) c[r.user.role] = (c[r.user.role] ?? 0) + 1
    return c
  }, [rows])
  const filteredRows = role === 'ALL' ? rows : rows.filter((r) => r.user.role === role)

  return (
    <div className="bg-white border border-border rounded-lg overflow-hidden flex flex-col">
      <div className="flex shrink-0 flex-col sm:flex-row sm:items-center justify-between gap-2 px-5 py-3 border-b border-border bg-surface">
        <h2 className="text-sm font-medium text-ink">{title}</h2>
        <WeekPicker weekStart={weekStart} onChange={setWeekStart} />
      </div>

      {!isLoading && !isError && rows.length > 0 && (
        <div className="shrink-0 flex flex-col lg:flex-row lg:items-center justify-between gap-2 px-4 py-2.5 border-b border-border">
          <RoleFilter roles={rolesPresent} value={role} counts={counts} onChange={setRole} />
          <Legend />
        </div>
      )}

      <div className="flex-1 min-h-0 overflow-auto max-h-[calc(100vh-260px)]">
        {isError ? (
          <div className="text-sm text-red-600 px-4 py-12 text-center">
            Failed to load overview. Try again.
          </div>
        ) : isLoading || !data ? (
          <div className="px-4 py-12 flex items-center justify-center">
            <div className="w-5 h-5 border-2 border-ink/20 border-t-ink rounded-full animate-spin" />
          </div>
        ) : filteredRows.length === 0 ? (
          <div className="text-sm text-muted px-4 py-12 text-center">{emptyLabel}</div>
        ) : (
          <OverviewTable
            days={data.days}
            rows={filteredRows}
            onOpenDay={(userId, date) => setOpenDay({ userId, date })}
          />
        )}
      </div>

      {openDay && (
        <DayDetailDrawer
          userId={openDay.userId}
          date={openDay.date}
          onClose={() => setOpenDay(null)}
        />
      )}
    </div>
  )
}
