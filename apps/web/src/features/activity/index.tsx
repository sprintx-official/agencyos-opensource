import { useState } from 'react'
import { isBdEquivalent } from '@agencyos/types'
import { useAuthStore } from '@/shared/lib/auth'
import { useActivityFeed, useActivityUsers, type ActivityFilters as Filters } from './api'
import { ActivityFilters } from './components/activity-filters'
import { ActivityTimeline } from './components/activity-timeline'

export function Activity() {
  const user = useAuthStore((s) => s.user)
  const isOwnerOrBD = user?.role === 'OWNER' || isBdEquivalent(user?.role)

  const [filters, setFilters] = useState<Filters>({
    entityType: 'ALL',
    userId: '',
    startDate: '',
    endDate: '',
  })

  const { data: users = [] } = useActivityUsers(isOwnerOrBD)
  const query = useActivityFeed(filters)
  const entries = query.data?.pages.flatMap((p) => p.data) ?? []

  return (
    <div className="flex flex-col h-full max-w-6xl mx-auto w-full px-4 py-4 sm:px-6 sm:py-6 md:px-8 md:py-8">
      <h1
        className="text-2xl text-ink mb-6 flex-shrink-0"
        style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}
      >
        Activity
      </h1>

      <ActivityFilters
        filters={filters}
        onChange={(patch) => setFilters((f) => ({ ...f, ...patch }))}
        users={users}
        showUserFilter={isOwnerOrBD}
      />

      <div className="flex-1 overflow-y-auto min-h-0">
        <ActivityTimeline
          entries={entries}
          isLoading={query.isLoading}
          hasNextPage={!!query.hasNextPage}
          isFetchingNextPage={query.isFetchingNextPage}
          onLoadMore={() => query.fetchNextPage()}
        />
      </div>
    </div>
  )
}
