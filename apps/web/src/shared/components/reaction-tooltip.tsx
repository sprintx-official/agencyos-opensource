import { Popover } from '@/shared/components/popover'

interface Reactor {
  userId: string
  name: string
}

interface ReactionTooltipProps {
  anchorEl: HTMLElement | null
  reactors: Reactor[]
  emoji: string
  currentUserId: string | undefined
}

function formatReactorList(reactors: Reactor[], currentUserId: string | undefined): string {
  const names = reactors.map((reactor) => (reactor.userId === currentUserId ? 'You' : reactor.name))
  const currentUserIndex = names.indexOf('You')
  if (currentUserIndex > 0) {
    names.splice(currentUserIndex, 1)
    names.unshift('You')
  }
  if (names.length === 1) return names[0]
  if (names.length === 2) return `${names[0]} and ${names[1]}`
  if (names.length <= 5) {
    return `${names.slice(0, -1).join(', ')}, and ${names[names.length - 1]}`
  }
  return `${names.slice(0, 4).join(', ')}, and ${names.length - 4} more`
}

export function ReactionTooltip({
  anchorEl,
  reactors,
  emoji,
  currentUserId,
}: ReactionTooltipProps) {
  return (
    <Popover
      anchorElement={anchorEl}
      open={!!anchorEl}
      side="top"
      align="center"
      offset={6}
      className="pointer-events-none"
    >
      <div
        role="tooltip"
        className="max-w-[220px] rounded-md bg-ink px-2.5 py-1.5 text-center text-[11px] leading-snug text-white shadow-lg"
      >
        <div className="font-medium">{formatReactorList(reactors, currentUserId)}</div>
        <div className="mt-0.5 text-[10px] text-white/60">reacted with {emoji}</div>
      </div>
    </Popover>
  )
}
