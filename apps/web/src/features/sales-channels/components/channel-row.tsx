import { platformStyle } from '@/shared/lib/constants'
import type { SalesChannel } from '@agencyos/types'
import { channelTypeBadge, channelStatusBadge } from '../types'
import type { SalesChannelType, SalesChannelStatus } from '../types'

const dateFmt = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
})

export function ChannelRow({ channel, onClick }: { channel: SalesChannel; onClick: () => void }) {
  const typeBadge = channelTypeBadge[channel.type as SalesChannelType] ?? channelTypeBadge.OTHER
  const statusBadge =
    channelStatusBadge[channel.status as SalesChannelStatus] ?? channelStatusBadge.ACTIVE
  const platform = platformStyle[channel.platform] ?? {
    bg: 'bg-gray-50',
    text: 'text-gray-600',
    label: channel.platform,
  }

  return (
    <tr onClick={onClick} className="cursor-pointer transition-colors hover:bg-warm">
      <td className="px-4 py-2">
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation()
            onClick()
          }}
          className="max-w-xs truncate text-left font-medium text-ink focus-visible:outline-2 focus-visible:outline-accent"
        >
          {channel.name}
        </button>
      </td>
      <td className="px-4 py-2">
        <span
          className={`inline-flex rounded-md px-2 py-0.5 text-[11px] font-medium ${platform.bg} ${platform.text}`}
        >
          {platform.label}
        </span>
      </td>
      <td className="px-4 py-2">
        <span
          className={`inline-flex rounded-md px-2 py-0.5 text-[11px] font-medium ${typeBadge.bg} ${typeBadge.text}`}
        >
          {typeBadge.label}
        </span>
      </td>
      <td className="px-4 py-2 text-muted">
        {channel.owner ? `${channel.owner.firstName} ${channel.owner.lastName}` : '—'}
      </td>
      <td className="px-4 py-2">
        <span
          className={`inline-flex rounded-md px-2 py-0.5 text-[11px] font-medium ${statusBadge.bg} ${statusBadge.text}`}
        >
          {statusBadge.label}
        </span>
      </td>
      <td className="px-4 py-2 text-muted">{dateFmt.format(new Date(channel.createdAt))}</td>
      <td className="px-4 py-2 text-muted">{dateFmt.format(new Date(channel.updatedAt))}</td>
    </tr>
  )
}
