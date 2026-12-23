import { useEffect, useRef, useState } from 'react'
import type { HuddleParticipant } from '../store/huddle-store'
import { useHuddleStore } from '../store/huddle-store'
import { getRoom } from '../hooks/use-huddle'
import { getHuddleStageLayout } from '../lib/huddle-stage'
import { HuddleParticipantTile } from './huddle-participant-tile'
import { HuddleGhostTile } from './huddle-ghost-tile'
import type { GhostTile } from '../hooks/use-huddle-ghosts'

const FLOAT_MARGIN = 12

function FloatingSelfTile({
  participant,
  huddleId,
  isActive,
  isAdmin,
}: {
  participant: HuddleParticipant
  huddleId: string
  isActive: boolean
  isAdmin: boolean
}) {
  const [offset, setOffset] = useState({ right: FLOAT_MARGIN, bottom: FLOAT_MARGIN })
  const start = useRef<{ x: number; y: number; right: number; bottom: number } | null>(null)
  const tileRef = useRef<HTMLDivElement>(null)

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return
    e.stopPropagation()
    start.current = { x: e.clientX, y: e.clientY, ...offset }
    e.currentTarget.setPointerCapture(e.pointerId)
  }

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const from = start.current
    const tile = tileRef.current
    const stage = tile?.parentElement
    if (!from || !tile || !stage) return
    const maxRight = stage.clientWidth - tile.offsetWidth - FLOAT_MARGIN
    const maxBottom = stage.clientHeight - tile.offsetHeight - FLOAT_MARGIN
    const clamp = (v: number, max: number) => Math.min(Math.max(v, FLOAT_MARGIN), max)
    setOffset({
      right: clamp(from.right - (e.clientX - from.x), maxRight),
      bottom: clamp(from.bottom - (e.clientY - from.y), maxBottom),
    })
  }

  return (
    <div
      ref={tileRef}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={() => (start.current = null)}
      style={{ right: offset.right, bottom: offset.bottom }}
      className="absolute z-10 aspect-video w-[clamp(140px,22%,260px)] cursor-grab touch-none rounded-xl shadow-[0_8px_30px_rgba(0,0,0,0.55)] active:cursor-grabbing"
      title="Drag to move"
    >
      <HuddleParticipantTile
        participant={participant}
        isActive={isActive}
        isPinned={false}
        isAdmin={isAdmin}
        huddleId={huddleId}
        fit="cover"
        compact
      />
    </div>
  )
}

export function HuddleSpeakerView({
  participants,
  ghosts,
  activeSpeakerId,
  pinnedParticipants,
  isAdmin,
  huddleId,
}: {
  participants: HuddleParticipant[]
  ghosts: GhostTile[]
  activeSpeakerId: string | null
  pinnedParticipants: Set<string>
  isAdmin: boolean
  huddleId: string
}) {
  useHuddleStore((s) => s.mediaEpoch)
  const [focusedId, setFocusedId] = useState<string | null>(null)
  const previousStageId = useRef<string | null>(null)

  const layout = getHuddleStageLayout({
    participantIds: participants.map((p) => p.identity),
    localId: getRoom()?.localParticipant.identity ?? null,
    pinnedIds: pinnedParticipants,
    focusedId,
    activeSpeakerId,
    previousStageId: previousStageId.current,
  })

  useEffect(() => {
    previousStageId.current = layout.stageId
  }, [layout.stageId])

  const byId = new Map(participants.map((p) => [p.identity, p]))
  const stage = layout.stageId ? byId.get(layout.stageId) : undefined
  const floatingSelf = layout.floatingSelfId ? byId.get(layout.floatingSelfId) : undefined
  const strip = layout.stripIds.flatMap((id) => byId.get(id) ?? [])
  const hasStrip = strip.length > 0 || ghosts.length > 0

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-hidden p-2">
      <div className="relative min-h-0 flex-1 overflow-hidden rounded-2xl bg-black">
        {stage && (
          <HuddleParticipantTile
            participant={stage}
            isActive={false}
            isPinned={pinnedParticipants.has(stage.identity)}
            isAdmin={isAdmin}
            huddleId={huddleId}
            fit="contain"
            onSelect={focusedId ? () => setFocusedId(null) : undefined}
          />
        )}
        {floatingSelf && (
          <FloatingSelfTile
            participant={floatingSelf}
            huddleId={huddleId}
            isActive={floatingSelf.identity === activeSpeakerId}
            isAdmin={isAdmin}
          />
        )}
      </div>

      {hasStrip && (
        <div className="flex h-28 shrink-0 justify-center gap-2 overflow-x-auto">
          {strip.map((p) => (
            <div
              key={p.identity}
              className="aspect-video h-full shrink-0"
              title="Click to show big"
            >
              <HuddleParticipantTile
                participant={p}
                isActive={p.identity === activeSpeakerId}
                isPinned={pinnedParticipants.has(p.identity)}
                isAdmin={isAdmin}
                huddleId={huddleId}
                fit="cover"
                compact
                onSelect={() => setFocusedId(p.identity)}
              />
            </div>
          ))}
          {ghosts.map((g) => (
            <div key={g.userId} className="relative aspect-video h-full shrink-0">
              <HuddleGhostTile name={g.name} avatarUrl={g.avatarUrl} status={g.status} />
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
