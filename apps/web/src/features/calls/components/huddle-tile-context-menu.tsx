import { useEffect, useRef } from 'react'
import { toast } from 'sonner'
import { useAuthStore } from '@/shared/lib/auth'
import { useHuddleStore } from '../store/huddle-store'
import { muteParticipant, removeParticipant } from '../api/huddle-client'
import { canModerateCallParticipant } from '../lib/call-moderation'
import type { HuddleParticipant } from '../store/huddle-store'

interface Props {
  position: { x: number; y: number }
  participant: HuddleParticipant
  isAdmin: boolean
  isPinned: boolean
  huddleId: string
  onClose: () => void
}

export function HuddleTileContextMenu({
  position,
  participant,
  isAdmin,
  isPinned,
  huddleId,
  onClose,
}: Props) {
  const ref = useRef<HTMLDivElement>(null)
  const togglePinned = useHuddleStore((s) => s.togglePinned)
  const localUserId = useAuthStore((s) => s.user?.id)
  const canModerate = canModerateCallParticipant({
    isAdmin,
    localUserId,
    participantIdentity: participant.identity,
  })

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose()
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [onClose])

  async function handleMute() {
    onClose()
    try {
      const result = await muteParticipant(huddleId, participant.identity)
      if (result.muted) {
        toast.success(`${participant.name} muted`)
      } else {
        toast(`${participant.name} has no microphone track to mute`)
      }
    } catch {
      toast.error('Could not mute participant')
    }
  }

  async function handleRemove() {
    onClose()
    try {
      await removeParticipant(huddleId, participant.identity)
      toast.success(`${participant.name} removed from call`)
    } catch {
      toast.error('Could not remove participant')
    }
  }

  return (
    <div
      ref={ref}
      className="fixed z-[10000] min-w-[160px] bg-[#18181b] border border-white/[0.08] rounded-lg shadow-xl py-1"
      style={{ top: position.y, left: position.x }}
    >
      <button
        type="button"
        onClick={() => {
          togglePinned(participant.identity)
          onClose()
        }}
        className="w-full text-left px-3 py-1.5 text-[13px] text-white/80 hover:bg-white/[0.06] transition-colors"
      >
        {isPinned ? 'Unpin' : 'Pin to grid'}
      </button>

      {canModerate && (
        <>
          <div className="my-1 border-t border-white/[0.06]" />
          <button
            data-manage="conversations"
            type="button"
            onClick={() => void handleMute()}
            className="w-full text-left px-3 py-1.5 text-[13px] text-white/80 hover:bg-white/[0.06] transition-colors"
          >
            Mute participant
          </button>
          <button
            data-manage="conversations"
            type="button"
            onClick={() => void handleRemove()}
            className="w-full text-left px-3 py-1.5 text-[13px] text-red-400 hover:bg-red-900/20 transition-colors"
          >
            Remove from call
          </button>
        </>
      )}
    </div>
  )
}
