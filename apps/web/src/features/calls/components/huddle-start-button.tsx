import { Headset } from 'lucide-react'
import { useHuddleStore } from '../store/huddle-store'
import { useHuddleLobby } from '../hooks/use-huddle'

interface Props {
  conversationId: string
}

export function HuddleStartButton({ conversationId }: Props) {
  const liveByConversation = useHuddleStore((s) => s.liveByConversation)
  const active = useHuddleStore((s) => s.active)
  const openLobby = useHuddleLobby()

  const live = liveByConversation[conversationId]
  const isActive = !!live
  const alreadyInThisHuddle = active?.conversationId === conversationId

  function handleClick() {
    if (alreadyInThisHuddle) return
    openLobby(conversationId, live?.huddleId)
  }

  if (isActive) {
    return (
      <button
        onClick={handleClick}
        disabled={alreadyInThisHuddle}
        className="relative flex items-center gap-1 px-2 py-1.5 rounded-md text-xs font-medium bg-red-500/10 text-red-600 hover:bg-red-500/20 transition-colors disabled:opacity-50 disabled:cursor-default"
        title={`Join huddle · ${live.count}`}
        aria-label={`Join huddle, ${live.count} in call`}
      >
        <Headset className="h-4 w-4" />
        <span>{live.count}</span>
      </button>
    )
  }

  return (
    <button
      data-manage="conversations"
      onClick={handleClick}
      className="p-1.5 rounded-md text-muted hover:text-ink hover:bg-warm transition-colors"
      title="Start a huddle"
      aria-label="Start a huddle"
    >
      <Headset className="h-4 w-4" />
    </button>
  )
}
