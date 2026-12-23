import type { AnalyticsDateRange } from '../sales-channel-analytics'
import { AnalyticsEntriesTable } from './analytics-entries-table'

interface Props {
  channelId: string
  range: AnalyticsDateRange
  onSuccess: () => void
}

export function AnalyticsEntryForm({ channelId, range, onSuccess }: Props) {
  return <AnalyticsEntriesTable channelId={channelId} range={range} onCreateSuccess={onSuccess} />
}
