import { useState } from 'react'
import { useParams, Link } from 'react-router'
import { platformStyle } from '@/shared/lib/constants'
import { useMaskCurrency } from '@/shared/components/money'
import { AnalyticsEntryForm } from '@/features/sales-channels/components/analytics-entry-form'
import { AnalyticsBarChart } from './components/analytics-bar-chart'
import { AnalyticsDateRangeControl } from './components/analytics-date-range'
import { EditChannelModal } from './components/edit-channel-modal'
import {
  useChannelAnalytics,
  useChannelAnalyticsSummary,
  useSalesChannel,
} from './hooks/use-sales-channels'
import { channelTypeBadge, channelStatusBadge } from './types'
import {
  formatCtr,
  getAnalyticsRangeLabel,
  getPresetDateRange,
  type AnalyticsDateRange,
} from './sales-channel-analytics'
import type { SalesChannelType, SalesChannelStatus } from './types'

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-white border border-border rounded-xl p-4">
      <p className="text-[11px] font-medium text-muted uppercase tracking-wider mb-1">{label}</p>
      <p className="text-2xl font-semibold text-ink">{value}</p>
    </div>
  )
}

export default function SalesChannelDetail() {
  const { id } = useParams<{ id: string }>()
  const [dateRange, setDateRange] = useState<AnalyticsDateRange>(() => getPresetDateRange('30d'))
  const [showEdit, setShowEdit] = useState(false)
  const maskCurrency = useMaskCurrency()

  const { data: channel, isLoading } = useSalesChannel(id)
  const { data: summary } = useChannelAnalyticsSummary(id, dateRange)
  const { data: analytics = [] } = useChannelAnalytics(id, dateRange)

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-2 border-border border-t-ink rounded-full animate-spin" />
      </div>
    )
  }

  if (!channel) {
    return (
      <div className="flex flex-col items-center justify-center h-64">
        <p className="text-muted text-sm">Sales channel not found</p>
        <Link to="/sales-channels" className="text-sm text-ink underline mt-2">
          Back to Sales Channels
        </Link>
      </div>
    )
  }

  const typeStyle = channelTypeBadge[channel.type as SalesChannelType] ?? channelTypeBadge.OTHER
  const statusStyle =
    channelStatusBadge[channel.status as SalesChannelStatus] ?? channelStatusBadge.ACTIVE
  const platformLabel =
    platformStyle[channel.platform]?.label ??
    channel.platform.charAt(0) + channel.platform.slice(1).toLowerCase()
  const platformBadge = platformStyle[channel.platform] ?? {
    bg: 'bg-gray-100',
    text: 'text-gray-500',
  }

  return (
    <div className="space-y-6">
      <nav className="flex items-center gap-2 text-sm text-muted">
        <Link to="/sales-channels" className="hover:text-ink transition-colors">
          Sales Channels
        </Link>
        <svg
          width="12"
          height="12"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        >
          <path d="M9 18l6-6-6-6" />
        </svg>
        <span className="text-ink">{channel.name}</span>
      </nav>

      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h1
            className="text-2xl text-ink mb-2 truncate"
            style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}
          >
            {channel.name}
          </h1>
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${typeStyle.bg} ${typeStyle.text}`}
            >
              {typeStyle.label}
            </span>
            <span
              className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${platformBadge.bg} ${platformBadge.text}`}
            >
              {platformLabel}
            </span>
            <span
              className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${statusStyle.bg} ${statusStyle.text}`}
            >
              {statusStyle.label}
            </span>
            {channel.url && (
              <a
                href={channel.url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs text-blue-600 hover:underline truncate max-w-xs"
              >
                {channel.url}
              </a>
            )}
          </div>
        </div>
        <button
          data-manage="salesChannels"
          onClick={() => setShowEdit(true)}
          className="flex-shrink-0 flex items-center gap-1.5 px-3 py-2 text-sm text-muted border border-border rounded-lg hover:text-ink hover:bg-warm transition-colors"
        >
          <svg
            className="w-4 h-4"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            viewBox="0 0 24 24"
          >
            <path
              d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          Edit
        </button>
      </div>

      <AnalyticsDateRangeControl range={dateRange} onChange={setDateRange} />

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        <StatCard
          label="Impressions"
          value={summary ? summary.totalImpressions.toLocaleString() : '—'}
        />
        <StatCard label="Clicks" value={summary ? summary.totalClicks.toLocaleString() : '—'} />
        <StatCard
          label="Conversions"
          value={summary ? summary.totalConversions.toLocaleString() : '—'}
        />
        <StatCard label="Total Spend" value={summary ? maskCurrency(summary.totalSpend) : '—'} />
        <StatCard
          label="CTR"
          value={summary ? formatCtr(summary.totalClicks, summary.totalImpressions) : '—'}
        />
      </div>

      <div className="bg-white border border-border rounded-xl p-5">
        <h3 className="text-sm font-semibold text-ink mb-4">
          Impressions & Clicks — {getAnalyticsRangeLabel(dateRange)}
        </h3>
        <AnalyticsBarChart data={analytics} />
      </div>

      <div>
        <h2
          className="text-lg text-ink mb-4"
          style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}
        >
          Log Analytics
        </h2>
        <AnalyticsEntryForm channelId={id!} range={dateRange} onSuccess={() => {}} />
      </div>

      {showEdit && <EditChannelModal channel={channel} onClose={() => setShowEdit(false)} />}
    </div>
  )
}
