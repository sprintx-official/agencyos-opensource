import { cn, getAvatarColor, getInitials } from '@/shared/lib/utils'
import type { HuddleRecipientStatus } from '@agencyos/types'

interface Props {
  name: string
  avatarUrl: string | null
  status: HuddleRecipientStatus
}

const STATUS_LABEL: Record<Exclude<HuddleRecipientStatus, 'JOINED'>, string> = {
  CALLING: 'Calling…',
  RINGING: 'Ringing…',
  ANSWERING: 'Connecting…',
  DECLINED: 'Declined',
  BUSY: 'Busy',
  MISSED: 'No answer',
  REMOVED: 'Removed',
}

export function HuddleGhostTile({ name, avatarUrl, status }: Props) {
  if (status === 'JOINED') return null
  const ringing = status === 'RINGING'

  return (
    <div
      className={cn(
        'relative flex h-full w-full flex-col items-center justify-center gap-3 overflow-hidden rounded-2xl bg-gradient-to-b from-zinc-800/70 to-zinc-900/80 ring-1 ring-white/[0.04] select-none cursor-default transition-opacity',
        !ringing && 'opacity-60',
      )}
    >
      <div className="relative">
        {ringing && (
          <span className="absolute inset-0 -m-2 animate-ping rounded-full bg-white/10" />
        )}
        {avatarUrl ? (
          <img
            src={avatarUrl}
            alt={name}
            className={cn(
              'h-20 w-20 rounded-full object-cover ring-2 ring-white/10',
              ringing ? 'opacity-70' : 'opacity-50',
            )}
          />
        ) : (
          <span
            className={cn(
              'flex h-20 w-20 items-center justify-center rounded-full text-2xl font-semibold text-white ring-2 ring-white/10',
              getAvatarColor(name),
              ringing ? 'opacity-70' : 'opacity-50',
            )}
          >
            {getInitials(name)}
          </span>
        )}
      </div>

      <span className="absolute bottom-3 left-3 truncate rounded-lg bg-black/45 px-2 py-1 text-xs font-medium text-white/85 backdrop-blur-md">
        {name}
      </span>

      <span
        className={cn(
          'flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium',
          status === 'DECLINED' || status === 'BUSY' || status === 'REMOVED'
            ? 'bg-red-500/15 text-red-300'
            : 'bg-white/10 text-white/70',
        )}
      >
        {ringing && (
          <span className="relative flex h-1.5 w-1.5">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-white/70" />
            <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-white/70" />
          </span>
        )}
        {STATUS_LABEL[status]}
      </span>
    </div>
  )
}
