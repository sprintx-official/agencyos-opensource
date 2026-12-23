import { useState } from 'react'
import { cn } from '@/shared/lib/utils'
import type { HuddleParticipant } from '../store/huddle-store'
import { HuddleTileContextMenu } from './huddle-tile-context-menu'
import { ParticipantVideo } from './huddle-video'

export function HuddleParticipantTile({
  participant,
  isActive,
  isPinned,
  isAdmin,
  huddleId,
  fit = 'contain',
  compact = false,
  onSelect,
}: {
  participant: HuddleParticipant
  isActive: boolean
  isPinned: boolean
  isAdmin: boolean
  huddleId: string
  fit?: 'cover' | 'contain'
  compact?: boolean
  onSelect?: () => void
}) {
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null)

  return (
    <>
      <div
        className={cn(
          'relative flex h-full w-full flex-col items-center justify-center overflow-hidden bg-gradient-to-b from-zinc-800/70 to-zinc-900/80 select-none ring-1 ring-white/[0.04] transition-shadow',
          compact ? 'rounded-xl' : 'rounded-2xl',
          onSelect && 'cursor-pointer',
          isActive && 'ring-2 ring-emerald-400/80 shadow-[0_0_0_4px_rgba(16,185,129,0.12)]',
          isPinned && !isActive && 'ring-2 ring-blue-400/70',
        )}
        onClick={onSelect}
        onContextMenu={(e) => {
          e.preventDefault()
          setMenu({ x: e.clientX, y: e.clientY })
        }}
      >
        <ParticipantVideo
          identity={participant.identity}
          name={participant.name}
          camOn={participant.camOn}
          fit={fit}
          avatarSize={compact ? 'w-10 h-10 text-sm' : undefined}
        />
        <span
          className={cn(
            'absolute flex max-w-[calc(100%-1rem)] items-center gap-1.5 rounded-lg bg-black/45 font-medium text-white/85 backdrop-blur-md',
            compact
              ? 'bottom-1.5 left-1.5 px-1.5 py-0.5 text-[10px]'
              : 'bottom-3 left-3 px-2 py-1 text-xs',
          )}
        >
          {!participant.micOn && (
            <svg
              className="h-3 w-3 shrink-0 text-red-400"
              viewBox="0 0 16 16"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
            >
              <line x1="2" y1="2" x2="14" y2="14" />
              <path d="M6 6.5V3a2 2 0 014 0v3.5" />
              <path d="M4.5 9A3.5 3.5 0 0012 9M8 12.5V15M5.5 15h5" />
            </svg>
          )}
          <span className="truncate">{participant.name}</span>
        </span>
      </div>

      {menu && (
        <HuddleTileContextMenu
          position={menu}
          participant={participant}
          isAdmin={isAdmin}
          isPinned={isPinned}
          huddleId={huddleId}
          onClose={() => setMenu(null)}
        />
      )}
    </>
  )
}
