import { useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useTeamDaily, useTeamWeekly } from '../api'
import type { TeamDailySummary, TeamWeeklyDTO } from '../types'
import { TodayAttendanceCard } from './attendance-summary-cards'
import { localDateStr } from './date-helpers'
import { usePolicy } from '@/shared/hooks/use-policy'
import { isoWeekdayOf } from '@agencyos/validation'

const EMPTY_SUMMARY: TeamDailySummary = {
  totalStrength: 0,
  present: 0,
  notPresent: 0,
  late: 0,
  onLeave: 0,
  remote: 0,
}

function weekStartFromDate(d: Date): string {
  const day = d.getDay()
  const monday = new Date(d)
  monday.setDate(d.getDate() - ((day + 6) % 7))
  return localDateStr(monday)
}

function shiftWeek(weekStart: string, deltaDays: number): string {
  const [y, m, d] = weekStart.split('-').map(Number)
  const dt = new Date(y, m - 1, d + deltaDays)
  return localDateStr(dt)
}

function shortDay(dateStr: string): string {
  const d = new Date(dateStr + 'T00:00:00')
  return ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d.getDay()]
}

function dayOfMonth(dateStr: string): number {
  return Number(dateStr.slice(8, 10))
}

function weekRangeLabel(weekStart: string): string {
  const [y, m, d] = weekStart.split('-').map(Number)
  const start = new Date(y, m - 1, d)
  const end = new Date(y, m - 1, d + 6)
  const startMonth = start.toLocaleDateString([], { month: 'short' })
  const endMonth = end.toLocaleDateString([], { month: 'short' })
  if (start.getMonth() === end.getMonth()) {
    return `${startMonth} ${start.getDate()}–${end.getDate()}`
  }
  return `${startMonth} ${start.getDate()} – ${endMonth} ${end.getDate()}`
}

function weeklyRate(users: TeamWeeklyDTO['users'], dateStr: string): number {
  if (users.length === 0) return 0
  const present = users.filter(
    (u) => (u.days.find((d) => d.date === dateStr)?.netMs ?? 0) > 0,
  ).length
  return present / users.length
}

export function TeamStatsCard() {
  const today = localDateStr(new Date())
  const { data: daily } = useTeamDaily(today)
  return <TodayAttendanceCard summary={daily?.summary ?? EMPTY_SUMMARY} />
}

export function TeamSideWidgets() {
  const today = localDateStr(new Date())

  return <TrendsPanel today={today} />
}

function TrendsPanel({ today }: { today: string }) {
  const { workingDays } = usePolicy()
  const currentWeekStart = weekStartFromDate(new Date())
  const [weekStart, setWeekStart] = useState(currentWeekStart)
  const { data: weekly } = useTeamWeekly(weekStart)
  const isCurrentWeek = weekStart === currentWeekStart

  const weekDays = weekly?.users[0]?.days.map((d) => d.date) ?? []
  const rates = weekDays.map((d) => weeklyRate(weekly?.users ?? [], d))
  const weekdayRates = rates.filter((_, i) => workingDays.includes(isoWeekdayOf(weekDays[i])))
  const avg = weekdayRates.length
    ? Math.round((weekdayRates.reduce((a, b) => a + b, 0) / weekdayRates.length) * 1000) / 10
    : 0

  return (
    <div className="rounded-xl border border-border bg-white p-5">
      <div className="flex items-center justify-between gap-3">
        <h3
          className="text-lg text-ink leading-tight"
          style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}
        >
          Attendance Trends
        </h3>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setWeekStart((w) => shiftWeek(w, -7))}
            aria-label="Previous week"
            className="inline-flex h-7 w-7 items-center justify-center rounded-md text-muted hover:bg-warm hover:text-ink transition cursor-pointer"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setWeekStart(currentWeekStart)}
            disabled={isCurrentWeek}
            className="inline-flex h-7 items-center rounded-md px-2 text-[10px] uppercase tracking-wider transition cursor-pointer disabled:cursor-not-allowed disabled:opacity-30 hover:bg-warm text-muted hover:text-ink"
          >
            Today
          </button>
          <button
            type="button"
            onClick={() => setWeekStart((w) => shiftWeek(w, 7))}
            aria-label="Next week"
            className="inline-flex h-7 w-7 items-center justify-center rounded-md text-muted hover:bg-warm hover:text-ink transition cursor-pointer"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>
      <div className="mt-1 text-[10px] uppercase tracking-wider text-muted tabular-nums">
        {weekRangeLabel(weekStart)}
      </div>

      <WeekChart days={weekDays} rates={rates} today={today} />

      <div className="mt-4 flex items-end justify-between border-t border-border pt-3">
        <div>
          <div className="text-[10px] uppercase tracking-wider text-muted">Weekly avg</div>
          <div className="text-xl font-semibold text-ink tabular-nums leading-tight mt-0.5">
            {avg}
            <span className="text-sm text-muted ml-0.5">%</span>
          </div>
        </div>
        <div className="text-right">
          <div className="text-[10px] uppercase tracking-wider text-muted">Target</div>
          <div className="text-xl font-semibold text-ink tabular-nums leading-tight mt-0.5">
            95
            <span className="text-sm text-muted ml-0.5">%</span>
          </div>
        </div>
      </div>
    </div>
  )
}

interface WeekChartProps {
  days: string[]
  rates: number[]
  today: string
}

function WeekChart({ days, rates, today }: WeekChartProps) {
  const { workingDays } = usePolicy()
  if (days.length === 0) {
    return (
      <div className="mt-5 h-32 flex items-center justify-center text-xs text-muted">
        No data for this week.
      </div>
    )
  }
  const targetPct = 95
  return (
    <div className="mt-5">
      <div className="relative h-32 pl-6 pr-1">
        <div className="absolute left-0 inset-y-0 flex flex-col justify-between text-[9px] text-muted/70 tabular-nums uppercase tracking-wider">
          <span>100</span>
          <span>50</span>
          <span>0</span>
        </div>
        <div
          className="absolute left-6 right-1 border-t border-dashed border-ink/30 pointer-events-none"
          style={{ top: `${100 - targetPct}%` }}
        >
          <span className="absolute -top-2.5 right-0 bg-white px-1 text-[9px] uppercase tracking-wider text-ink/60 tabular-nums">
            95
          </span>
        </div>
        <div className="grid h-full grid-cols-7 gap-1.5 items-end">
          {days.map((dateStr, i) => {
            const rate = rates[i]
            const isToday = dateStr === today
            const weekend = !workingDays.includes(isoWeekdayOf(dateStr))
            const pct = Math.round(rate * 100)
            return (
              <div key={dateStr} className="relative flex h-full flex-col justify-end items-center">
                <span
                  className={`absolute text-[9px] tabular-nums leading-none ${
                    isToday ? 'text-ink font-semibold' : 'text-muted'
                  }`}
                  style={{ bottom: `calc(${Math.max(rate * 100, 0)}% + 4px)` }}
                >
                  {rate > 0 ? `${pct}` : ''}
                </span>
                <div
                  className={`w-full max-w-6 rounded-t-sm transition-all ${
                    isToday ? 'bg-ink' : weekend ? 'bg-warm border border-border' : 'bg-ink/25'
                  }`}
                  style={{ height: rate > 0 ? `${Math.max(rate * 100, 3)}%` : '2px' }}
                  title={`${shortDay(dateStr)} ${dayOfMonth(dateStr)}: ${pct}%`}
                />
              </div>
            )
          })}
        </div>
      </div>
      <div className="mt-2 grid grid-cols-7 gap-1.5 pl-6 pr-1">
        {days.map((dateStr) => {
          const isToday = dateStr === today
          return (
            <div key={dateStr} className="flex flex-col items-center">
              <span
                className={`text-[9px] uppercase tracking-wider leading-none ${
                  isToday ? 'text-ink font-semibold' : 'text-muted'
                }`}
              >
                {shortDay(dateStr).slice(0, 1)}
              </span>
              <span
                className={`text-[10px] tabular-nums leading-tight mt-0.5 ${
                  isToday ? 'text-ink font-semibold' : 'text-muted'
                }`}
              >
                {dayOfMonth(dateStr)}
              </span>
            </div>
          )
        })}
      </div>
    </div>
  )
}
