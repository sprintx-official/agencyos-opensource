import { useState } from 'react'
import { MyDailyView } from './my-daily-view'
import { MyWeeklyView } from './my-weekly-view'
import { MyMonthlyView } from './my-monthly-view'
import { YearlyView } from './yearly-view'
import { WorkStatusSummary } from '@/features/work-status/components/work-status-summary'

type SubTab = 'daily' | 'weekly' | 'monthly' | 'yearly'

const SUB_TABS: { id: SubTab; label: string }[] = [
  { id: 'daily', label: 'Daily' },
  { id: 'weekly', label: 'Weekly' },
  { id: 'monthly', label: 'Monthly' },
  { id: 'yearly', label: 'Yearly' },
]

export function MyAttendanceTab() {
  const [tab, setTab] = useState<SubTab>('monthly')

  return (
    <div>
      <div className="mb-4 max-w-xl">
        <WorkStatusSummary />
      </div>

      <div className="mb-4">
        <div className="inline-flex gap-0.5 rounded-lg bg-warm p-1">
          {SUB_TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`rounded-md px-3 py-1 text-xs font-medium transition cursor-pointer ${
                tab === t.id ? 'bg-white text-ink shadow-sm' : 'text-muted hover:text-ink'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {tab === 'daily' && <MyDailyView />}
      {tab === 'weekly' && <MyWeeklyView />}
      {tab === 'monthly' && <MyMonthlyView />}
      {tab === 'yearly' && <YearlyView />}
    </div>
  )
}
