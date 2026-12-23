import { useState } from 'react'
import { useTeamMonthly } from '@/features/attendance/api'
import { MonthlyPersonAttendance } from '@/features/attendance/components/monthly-person-modal'
import { monthLabel } from '@/features/attendance/components/monthly-attendance-helpers'
import { PeriodNav } from '@/features/attendance/components/my-attendance-shared'
import { YearlyView } from '@/features/attendance/components/yearly-view'
import { todayDateOnly } from '@/shared/lib/date-only'

const PERIODS = ['Monthly', 'Yearly'] as const

export function EmployeeAttendanceTab({ userId }: { userId: string }) {
  const [period, setPeriod] = useState<(typeof PERIODS)[number]>('Monthly')

  return (
    <section className="min-w-0 space-y-4">
      <div
        role="group"
        aria-label="Attendance period"
        className="inline-flex gap-1 rounded-lg border border-border bg-panel p-1"
      >
        {PERIODS.map((item) => (
          <button
            key={item}
            type="button"
            aria-pressed={period === item}
            onClick={() => setPeriod(item)}
            className={`rounded-md px-3 py-1.5 text-sm font-medium ${period === item ? 'bg-warm text-ink' : 'text-muted hover:bg-surface'}`}
          >
            {item}
          </button>
        ))}
      </div>
      {period === 'Monthly' ? (
        <EmployeeMonthlyAttendance userId={userId} />
      ) : (
        <YearlyView employeeUserId={userId} />
      )}
    </section>
  )
}

function EmployeeMonthlyAttendance({ userId }: { userId: string }) {
  const [month, setMonth] = useState(() => todayDateOnly().slice(0, 7))
  const attendance = useTeamMonthly(month, userId)
  const record = attendance.data?.users.find((item) => item.user.id === userId)

  function changeMonth(offset: number) {
    setMonth((current) => {
      const [year, monthNumber] = current.split('-').map(Number)
      return new Date(Date.UTC(year, monthNumber - 1 + offset, 1)).toISOString().slice(0, 7)
    })
  }

  return (
    <section className="min-w-0 rounded-xl border border-border bg-panel p-4 sm:p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold text-ink">Monthly attendance</h2>
        <PeriodNav
          label={monthLabel(month)}
          onPrev={() => changeMonth(-1)}
          onNext={() => changeMonth(1)}
        />
      </div>
      {attendance.isError ? (
        <p role="alert" className="text-sm text-muted">
          Could not load monthly attendance.{' '}
          <button type="button" className="underline" onClick={() => void attendance.refetch()}>
            Try again
          </button>
        </p>
      ) : attendance.isPending ? (
        <p role="status" className="text-sm text-muted">
          Loading monthly attendance…
        </p>
      ) : record ? (
        <MonthlyPersonAttendance key={month} user={record} month={month} />
      ) : (
        <p className="text-sm text-muted">No attendance recorded this month.</p>
      )}
    </section>
  )
}
