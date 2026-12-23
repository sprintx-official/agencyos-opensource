import { useEffect, useRef, useState } from 'react'
import type { TeamHoursDay } from '@agencyos/types'
import { formatHoursDuration } from '@/shared/lib/format'
import {
  TeamHoursCellPopover,
  type TeamHoursOpenCell,
} from '@/features/tasks/components/team-hours-cell-popover'
import { WidgetCard } from './widget-card'
import { MemberDayGrid, type GridMember } from './member-day-grid'
import type { Period } from '../lib/period'
import type { TeamHoursResult } from '../types'

const PERIOD_LABEL: Record<Period, string> = {
  day: 'Today',
  week: 'This week',
  month: 'This month',
}

function fmt(hours: number): string {
  return hours === 0 ? '—' : formatHoursDuration(hours)
}

function dayHeader(dateStr: string): string {
  const d = new Date(`${dateStr}T00:00:00.000Z`)
  const weekday = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d.getUTCDay()]
  return `${weekday} ${d.getUTCMonth() + 1}/${d.getUTCDate()}`
}

interface OpenCell extends TeamHoursOpenCell {
  key: string
}

export function TeamHoursCard({ data, period }: { data: TeamHoursResult; period: Period }) {
  const [openCell, setOpenCell] = useState<OpenCell | null>(null)
  const popoverRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (!openCell) return
    function onMouseDown(e: MouseEvent) {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) setOpenCell(null)
    }
    document.addEventListener('mousedown', onMouseDown)
    return () => document.removeEventListener('mousedown', onMouseDown)
  }, [openCell])

  // Flatten role groups — in a team everyone is just a member (no role headers).
  const members: GridMember[] = data.groups.flatMap((g) => g.users.map((u) => u.user))
  const byMemberDate = new Map<string, Map<string, TeamHoursDay>>()
  for (const g of data.groups) {
    for (const u of g.users) {
      const m = new Map<string, TeamHoursDay>()
      for (const d of u.daily) m.set(d.date, d)
      byMemberDate.set(u.user.id, m)
    }
  }

  const renderCell = (memberId: string, date: string) => {
    const day = byMemberDate.get(memberId)?.get(date)
    const total = day?.total ?? 0
    return (
      <button
        type="button"
        onClick={(e) => {
          const rect = e.currentTarget.getBoundingClientRect()
          const key = `${memberId}|${date}`
          setOpenCell((prev) =>
            prev?.key === key
              ? null
              : {
                  key,
                  userId: memberId,
                  breakdown: day?.breakdown ?? [],
                  date,
                  x: rect.right,
                  y: rect.bottom + 4,
                },
          )
        }}
        className={`block w-full cursor-pointer text-center tabular-nums transition-colors hover:text-ink/60 ${
          total > 0 ? 'text-ink' : 'text-muted'
        }`}
      >
        {fmt(total)}
      </button>
    )
  }

  const renderFooterCell = (date: string) => {
    let sum = 0
    for (const m of byMemberDate.values()) sum += m.get(date)?.total ?? 0
    return (
      <span className="block text-center text-xs font-medium text-ink tabular-nums">
        {fmt(sum)}
      </span>
    )
  }

  return (
    <WidgetCard
      title="Hours tracked"
      meta={PERIOD_LABEL[period]}
      bodyClassName="p-0 overflow-hidden rounded-b-xl"
    >
      <MemberDayGrid
        days={data.days}
        members={members}
        renderCell={renderCell}
        renderFooterCell={renderFooterCell}
      />

      {openCell && (
        <TeamHoursCellPopover
          cell={openCell}
          title={dayHeader(openCell.date)}
          popoverRef={popoverRef}
          left={Math.max(8, openCell.x - 288)}
          top={openCell.y}
          onClose={() => setOpenCell(null)}
        />
      )}
    </WidgetCard>
  )
}
