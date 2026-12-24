import { SelectMenu } from '@/shared/components/select-menu'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { platformStyle } from '@/shared/lib/constants'
import { useChannelOwnerOptions, useSalesChannelList } from './hooks/use-sales-channels'
import { ChannelRow } from './components/channel-row'
import { CreateChannelModal } from './components/create-channel-modal'
import {
  channelTypeBadge,
  channelStatusBadge,
  CHANNEL_TYPES,
  CHANNEL_STATUSES,
  PLATFORMS,
} from './types'
import type { SalesChannelStatus } from './types'

const typeFilterOptions = [
  { value: 'ALL', label: 'All' },
  ...CHANNEL_TYPES.map((t) => ({ value: t, label: channelTypeBadge[t].label })),
]

const platformFilterOptions = [
  { value: 'ALL', label: 'All' },
  ...PLATFORMS.map((p) => ({ value: p, label: platformStyle[p]?.label ?? p })),
]

export function SalesChannels() {
  const navigate = useNavigate()
  const [typeFilter, setTypeFilter] = useState<string>('ALL')
  const [platformFilter, setPlatformFilter] = useState<string>('ALL')
  const [statusFilter, setStatusFilter] = useState<string>('ACTIVE')
  const [showCreate, setShowCreate] = useState(false)

  const { data: channels = [], isLoading } = useSalesChannelList({
    type: typeFilter,
    platform: platformFilter,
    status: statusFilter,
  })
  const { data: users = [] } = useChannelOwnerOptions()

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h1
          className="text-2xl md:text-3xl text-ink leading-tight"
          style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}
        >
          Sales Channels
        </h1>
        <button
          data-manage="salesChannels"
          onClick={() => setShowCreate(true)}
          className="flex items-center gap-2 bg-accent text-surface text-sm font-medium px-4 py-1.5 rounded-lg hover:bg-accent/90 transition-colors"
        >
          <svg
            className="w-4 h-4"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            viewBox="0 0 24 24"
          >
            <path d="M12 5v14M5 12h14" strokeLinecap="round" />
          </svg>
          New Channel
        </button>
      </div>

      <div className="flex flex-wrap gap-3">
        <div className="flex items-center gap-1.5">
          <label className="text-xs text-muted font-medium uppercase tracking-wider">Type</label>
          <SelectMenu
            value={typeFilter}
            options={typeFilterOptions}
            onChange={setTypeFilter}
            ariaLabel="Type"
            className="min-w-32"
          />
        </div>

        <div className="flex items-center gap-1.5">
          <label className="text-xs text-muted font-medium uppercase tracking-wider">
            Platform
          </label>
          <SelectMenu
            value={platformFilter}
            options={platformFilterOptions}
            onChange={setPlatformFilter}
            ariaLabel="Platform"
            className="min-w-32"
          />
        </div>

        <div className="flex items-center gap-1.5">
          <label className="text-xs text-muted font-medium uppercase tracking-wider">Status</label>
          <div className="flex gap-1">
            {(['ALL', ...CHANNEL_STATUSES] as const).map((s) => (
              <button
                key={s}
                onClick={() => setStatusFilter(s)}
                className={`text-xs px-3 py-1.5 rounded-lg font-medium transition-colors ${
                  statusFilter === s ? 'bg-ink text-surface' : 'bg-warm text-muted hover:text-ink'
                }`}
              >
                {s === 'ALL' ? 'All' : channelStatusBadge[s as SalesChannelStatus].label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {isLoading ? (
        <div className="space-y-px overflow-hidden rounded-lg border border-border bg-white">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="h-10 animate-pulse bg-warm" />
          ))}
        </div>
      ) : channels.length === 0 ? (
        <div className="text-center py-20">
          <div className="w-14 h-14 rounded-2xl bg-warm flex items-center justify-center mx-auto mb-4">
            <svg
              className="w-7 h-7 text-muted"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              viewBox="0 0 24 24"
            >
              <path
                d="M11 5.882V19.24a1.76 1.76 0 0 1-3.417.592l-2.147-6.15M18 13a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm-7-1.5-.81 2.43A3.001 3.001 0 0 1 7.268 16m.748-10.662A5 5 0 0 1 18 8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>
          <p className="text-sm font-medium text-ink mb-1">No sales channels found</p>
          <p className="text-xs text-muted mb-4">
            Create your first sales channel to track performance.
          </p>
          <button
            data-manage="salesChannels"
            onClick={() => setShowCreate(true)}
            className="text-sm font-medium text-accent hover:underline"
          >
            Create a channel
          </button>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-border bg-white">
          <table className="w-full min-w-[760px] text-sm">
            <thead>
              <tr className="border-b border-border bg-surface text-left text-xs font-medium uppercase tracking-wide text-muted">
                <th className="px-4 py-2">Channel</th>
                <th className="px-4 py-2">Platform</th>
                <th className="px-4 py-2">Type</th>
                <th className="px-4 py-2">Owner</th>
                <th className="px-4 py-2">Status</th>
                <th className="px-4 py-2">Created</th>
                <th className="px-4 py-2">Updated</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {channels.map((channel) => (
                <ChannelRow
                  key={channel.id}
                  channel={channel}
                  onClick={() => navigate(`/sales-channels/${channel.id}`)}
                />
              ))}
            </tbody>
          </table>
        </div>
      )}

      {showCreate && <CreateChannelModal onClose={() => setShowCreate(false)} users={users} />}
    </div>
  )
}
