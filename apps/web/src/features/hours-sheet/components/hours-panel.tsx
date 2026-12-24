import { useState, useMemo } from 'react'
import { toast } from 'sonner'
import { useAuthStore } from '@/shared/lib/auth'
import { useWeeklyHours, useViewableUsers, useExportHours } from '../api'
import { WeeklyHoursGrid } from './weekly-hours-grid'
import { SharePopover } from './share-popover'
import { SelectMenu } from '@/shared/components/select-menu'
import { getMonday } from '@/shared/lib/utils'

function formatWeekRange(weekStart: string): string {
  const start = new Date(weekStart + 'T00:00:00.000Z')
  const end = new Date(start)
  end.setUTCDate(end.getUTCDate() + 6)
  const fmt = (d: Date) =>
    d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })
  return `${fmt(start)} - ${fmt(end)}`
}

function shiftWeek(weekStart: string, delta: number): string {
  const d = new Date(weekStart + 'T00:00:00.000Z')
  d.setUTCDate(d.getUTCDate() + delta * 7)
  return d.toISOString().split('T')[0]
}

export function HoursPanel() {
  const user = useAuthStore((s) => s.user)
  const [weekStart, setWeekStart] = useState(() => getMonday(new Date()))
  const [selectedUserId, setSelectedUserId] = useState<string | undefined>(undefined)
  const [showShare, setShowShare] = useState(false)

  const { data: viewableUsers = [] } = useViewableUsers()
  const { data, isLoading, isError } = useWeeklyHours(selectedUserId, weekStart)

  const role = user?.role
  const showSelector = role === 'OWNER' || viewableUsers.length > 0

  const teamMembers = useMemo(() => {
    if (!user) return viewableUsers
    return viewableUsers.filter((u) => u.id !== user.id)
  }, [viewableUsers, user])

  const exportHours = useExportHours()

  async function handleExport() {
    const weekEnd = shiftWeek(weekStart, 1)
    try {
      const blob = await exportHours.mutateAsync({ weekStart, weekEnd, userId: selectedUserId })
      const link = document.createElement('a')
      link.href = URL.createObjectURL(blob)
      link.download = `hours-${weekStart}-${weekEnd}.csv`
      link.click()
      URL.revokeObjectURL(link.href)
    } catch {
      toast.error('Failed to export hours')
    }
  }

  const selectorOptions = [
    { value: '', label: 'My Hours' },
    ...(role === 'OWNER' ? teamMembers : viewableUsers).map((u) => ({
      value: u.id,
      label: `${u.firstName} ${u.lastName}`,
      group: role === 'OWNER' ? 'All Team Members' : 'Shared with you',
    })),
  ]

  const emptyData = {
    rows: [],
    dailyTotals: {},
    benchDays: {},
    weekTotal: 0,
    benchTotal: 0,
    user: { id: '', firstName: '', lastName: '' },
  }

  return (
    <div className="bg-white border border-border rounded-xl p-5">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3
            className="text-lg text-ink leading-tight mb-1"
            style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}
          >
            Hours This Week
          </h3>
          <div className="flex items-center gap-1">
            <button
              onClick={() => setWeekStart((w) => shiftWeek(w, -1))}
              className="p-1 hover:bg-warm rounded transition-colors"
              aria-label="Previous week"
            >
              <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                <path
                  d="M9 11L5 7l4-4"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </button>
            <span className="text-sm font-medium min-w-[140px] text-center">
              {formatWeekRange(weekStart)}
            </span>
            <button
              onClick={() => setWeekStart((w) => shiftWeek(w, 1))}
              className="p-1 hover:bg-warm rounded transition-colors"
              aria-label="Next week"
            >
              <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                <path
                  d="M5 3l4 4-4 4"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleExport}
            className="text-xs px-3 py-1.5 border border-border rounded-lg text-muted hover:bg-warm hover:text-ink transition-colors"
          >
            Export
          </button>
          {role === 'OWNER' && (
            <div className="relative">
              <button
                data-manage="attendance"
                onClick={() => setShowShare((v) => !v)}
                className="text-xs px-3 py-1.5 border border-border rounded-lg text-muted hover:bg-warm hover:text-ink transition-colors"
              >
                Share
              </button>
              {showShare && <SharePopover onClose={() => setShowShare(false)} />}
            </div>
          )}
        </div>
      </div>

      {showSelector && (
        <div className="mb-4">
          <SelectMenu
            value={selectedUserId ?? ''}
            options={selectorOptions}
            onChange={(v) => setSelectedUserId(v || undefined)}
            ariaLabel="Hours of"
            className="min-w-48"
          />
        </div>
      )}

      {isError ? (
        <p className="text-sm text-red-600 text-center py-10">
          Failed to load hours. Refresh to try again.
        </p>
      ) : (
        <WeeklyHoursGrid data={data ?? emptyData} weekStart={weekStart} isLoading={isLoading} />
      )}
    </div>
  )
}
