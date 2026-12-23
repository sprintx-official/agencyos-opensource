import { useState } from 'react'
import { toast } from 'sonner'
import { EditableCell } from '@/features/accounts/components/editable-cell'
import type { ChannelAnalytics } from '@agencyos/types'
import {
  useChannelAnalyticsEntries,
  useCreateAnalyticsEntry,
  useUpdateAnalyticsEntry,
} from '../hooks/use-sales-channels'
import {
  formatCtr,
  getAnalyticsRangeLabel,
  parseAnalyticsMetric,
  type AnalyticsDateRange,
} from '../sales-channel-analytics'
import { AnalyticsDateCell } from './analytics-date-cell'
import { AnalyticsDraftRow, type AnalyticsDraft } from './analytics-draft-row'

const PAGE_SIZE = 20
const currencyFormatter = new Intl.NumberFormat('en-US', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

interface Props {
  channelId: string
  range: AnalyticsDateRange
  onCreateSuccess?: () => void
}

type EditableMetric = 'impressions' | 'clicks' | 'conversions' | 'spend'
export function AnalyticsEntriesTable({ channelId, range, onCreateSuccess }: Props) {
  const rangeKey = `${range.preset}:${range.startDate}:${range.endDate}`
  const [pageState, setPageState] = useState({ rangeKey, page: 1 })
  const [draft, setDraft] = useState<AnalyticsDraft>(createDraft)
  const page = pageState.rangeKey === rangeKey ? pageState.page : 1

  const { data, isLoading } = useChannelAnalyticsEntries(channelId, range, page, PAGE_SIZE)
  const updateMutation = useUpdateAnalyticsEntry(channelId)
  const createMutation = useCreateAnalyticsEntry(channelId, () => {
    setDraft(createDraft())
    onCreateSuccess?.()
  })

  function changePage(update: (current: number) => number) {
    setPageState((current) => ({
      rangeKey,
      page: update(current.rangeKey === rangeKey ? current.page : 1),
    }))
  }

  function setDraftField(field: keyof AnalyticsDraft, value: string) {
    setDraft((current) => ({ ...current, [field]: value }))
  }

  function saveDraft() {
    if (!draft.date) {
      toast.error('Date is required')
      return
    }

    try {
      const payload: Record<string, unknown> = { channelId, date: draft.date }
      for (const field of ['impressions', 'clicks', 'conversions'] as const) {
        if (draft[field] !== '') payload[field] = parseAnalyticsMetric(draft[field], 'integer')
      }
      if (draft.spend !== '') payload.spend = parseAnalyticsMetric(draft.spend, 'decimal')
      createMutation.mutate(payload)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Invalid analytics value')
    }
  }

  function saveMetric(entry: ChannelAnalytics, field: EditableMetric, value: string) {
    try {
      const parsed = parseAnalyticsMetric(value, field === 'spend' ? 'decimal' : 'integer')
      return updateMutation.mutateAsync({ analyticsId: entry.id, update: { [field]: parsed } })
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Invalid analytics value')
      return Promise.reject(error)
    }
  }

  function saveDate(entry: ChannelAnalytics, value: string) {
    return updateMutation.mutateAsync({ analyticsId: entry.id, update: { date: value } })
  }

  const entries = data?.data ?? []
  const pagination = data?.pagination ?? {
    page,
    limit: PAGE_SIZE,
    total: 0,
    totalPages: 0,
  }
  const firstEntry = pagination.total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1
  const lastEntry = Math.min(page * PAGE_SIZE, pagination.total)
  const shownTotalPages = Math.max(1, pagination.totalPages)

  return (
    <div className="bg-white border border-border rounded-xl overflow-hidden">
      <div className="px-5 py-3 border-b border-border">
        <h3 className="text-sm font-semibold text-ink">
          Analytics Entries — {getAnalyticsRangeLabel(range)}
        </h3>
      </div>

      <div className="overflow-x-auto">
        <table className="table-fixed w-full min-w-[940px] text-sm">
          <colgroup>
            <col className="w-44" />
            <col className="w-36" />
            <col className="w-28" />
            <col className="w-28" />
            <col className="w-36" />
            <col className="w-32" />
            <col className="w-24" />
          </colgroup>
          <thead>
            <tr className="border-b border-border bg-warm/40">
              {['Date', 'Impressions', 'Clicks', 'CTR', 'Conversions', 'Spend', ''].map((label) => (
                <th
                  key={label || 'actions'}
                  className={`${label === 'Date' ? 'text-left' : 'text-right'} px-5 py-3 text-xs font-medium text-muted uppercase tracking-wider`}
                >
                  {label || <span className="sr-only">Actions</span>}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            <AnalyticsDraftRow
              draft={draft}
              pending={createMutation.isPending}
              onChange={setDraftField}
              onSave={saveDraft}
              onClear={() => setDraft(createDraft())}
            />
            {isLoading && !data && (
              <tr>
                <td colSpan={7} className="px-5 py-8 text-center text-sm text-muted">
                  Loading analytics entries…
                </td>
              </tr>
            )}
            {!isLoading && entries.length === 0 && (
              <tr>
                <td colSpan={7} className="px-5 py-8 text-center text-sm text-muted">
                  No analytics entries for {getAnalyticsRangeLabel(range).toLowerCase()}.
                </td>
              </tr>
            )}
            {entries.map((entry) => (
              <tr key={entry.id} className="hover:bg-warm/20 transition-colors">
                <td className="px-5 py-3 min-w-40" data-field="date">
                  <AnalyticsDateCell
                    value={entry.date}
                    onSave={(value) => saveDate(entry, value)}
                  />
                </td>
                <MetricCell entry={entry} field="impressions" onSave={saveMetric} />
                <MetricCell entry={entry} field="clicks" onSave={saveMetric} />
                <td className="px-5 py-3 text-right text-muted tabular-nums">
                  {formatCtr(entry.clicks ?? 0, entry.impressions ?? 0)}
                </td>
                <MetricCell entry={entry} field="conversions" onSave={saveMetric} />
                <MetricCell entry={entry} field="spend" onSave={saveMetric} />
                <td aria-hidden="true" />
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {pagination.total > 0 && (
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-5 py-3 border-t border-border">
          <span className="text-xs text-muted">
            Showing {firstEntry}–{lastEntry} of {pagination.total}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => changePage((current) => Math.max(1, current - 1))}
              disabled={page <= 1}
              className="px-3 py-1.5 text-xs border border-border rounded-md text-muted hover:bg-warm disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              Previous
            </button>
            <span className="text-xs text-muted">
              Page {page} of {shownTotalPages}
            </span>
            <button
              type="button"
              onClick={() => changePage((current) => Math.min(shownTotalPages, current + 1))}
              disabled={page >= shownTotalPages}
              className="px-3 py-1.5 text-xs border border-border rounded-md text-muted hover:bg-warm disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

function MetricCell({
  entry,
  field,
  onSave,
}: {
  entry: ChannelAnalytics
  field: EditableMetric
  onSave: (entry: ChannelAnalytics, field: EditableMetric, value: string) => Promise<unknown>
}) {
  const value = entry[field]
  const rawValue = value == null ? '' : String(value)
  const isSpend = field === 'spend'
  const displayValue =
    value == null
      ? ''
      : isSpend
        ? currencyFormatter.format(Number(value))
        : Number(value).toLocaleString()

  return (
    <td className="px-5 py-3 text-right text-muted min-w-28" data-field={field}>
      <EditableCell
        value={rawValue}
        displayValue={displayValue}
        onSave={(draftValue) => onSave(entry, field, draftValue).then(() => undefined)}
        type="number"
        prefix={isSpend ? '$' : undefined}
        placeholder="—"
        className="text-right tabular-nums"
      />
    </td>
  )
}

function createDraft(): AnalyticsDraft {
  const today = new Date()
  return {
    date: `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`,
    impressions: '',
    clicks: '',
    conversions: '',
    spend: '',
  }
}
