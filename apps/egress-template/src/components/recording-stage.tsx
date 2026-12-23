import type { Room } from 'livekit-client'
import { cn } from '../lib/utils'
import {
  getCameraTrack,
  getScreenTrack,
  type RecordingParticipant,
} from '../lib/use-recording-room'
import { ParticipantVideo, ScreenShareView } from './recording-video'

function MicOffIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
    >
      <line x1="2" y1="2" x2="14" y2="14" />
      <path d="M6 6.5V3a2 2 0 014 0v3.5" />
      <path d="M4.5 9A3.5 3.5 0 0012 9M8 12.5V15M5.5 15h5" />
    </svg>
  )
}

function NameBadge({ participant }: { participant: RecordingParticipant }) {
  return (
    <span className="absolute bottom-3 left-3 flex items-center gap-1.5 rounded-lg bg-black/45 px-2 py-1 text-xs font-medium text-white/85 backdrop-blur-md">
      {!participant.micOn && <MicOffIcon className="h-3 w-3 shrink-0 text-red-400" />}
      <span className="truncate">{participant.name}</span>
    </span>
  )
}

export function RecordingStage({
  room,
  participants,
  activeSpeakerId,
  screenShareIdentity,
  mediaEpoch,
}: {
  room: Room | null
  participants: RecordingParticipant[]
  activeSpeakerId: string | null
  screenShareIdentity: string | null
  mediaEpoch: number
}) {
  const count = participants.length
  const tileBasis = count <= 1 ? '100%' : count <= 4 ? '46%' : '31%'
  const tileMaxWidth = count <= 1 ? 960 : count <= 2 ? 620 : count <= 4 ? 520 : 420

  return (
    <div className="flex h-full flex-col overflow-hidden bg-[#18181b]">
      <div className="flex flex-1 overflow-hidden">
        {screenShareIdentity ? (
          <div className="flex flex-1 flex-col gap-2 overflow-hidden p-3">
            <div className="min-h-0 flex-1 overflow-hidden rounded-xl bg-black">
              <ScreenShareView
                room={room}
                identity={screenShareIdentity}
                mediaEpoch={mediaEpoch}
                getTrack={getScreenTrack}
              />
            </div>
            <div className="flex h-24 shrink-0 gap-2 overflow-x-auto">
              {participants.map((p) => (
                <div
                  key={p.identity}
                  className={cn(
                    'relative aspect-video h-full shrink-0 overflow-hidden rounded-lg bg-zinc-800/80',
                    p.identity === activeSpeakerId && 'ring-2 ring-emerald-400',
                  )}
                >
                  <ParticipantVideo
                    room={room}
                    identity={p.identity}
                    name={p.name}
                    mediaEpoch={mediaEpoch}
                    camOn={p.camOn}
                    getTrack={getCameraTrack}
                    avatarSize="w-10 h-10 text-sm"
                  />
                  <NameBadge participant={p} />
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="flex flex-1 flex-wrap content-center items-center justify-center gap-3 overflow-auto p-4">
            {participants.map((p) => (
              <div
                key={p.identity}
                className="aspect-video min-w-[240px] flex-1"
                style={{ maxWidth: tileMaxWidth, flexBasis: tileBasis }}
              >
                <div
                  className={cn(
                    'relative flex h-full w-full flex-col items-center justify-center overflow-hidden rounded-2xl bg-gradient-to-b from-zinc-800/70 to-zinc-900/80 ring-1 ring-white/[0.04]',
                    p.identity === activeSpeakerId &&
                      'ring-2 ring-emerald-400/80 shadow-[0_0_0_4px_rgba(16,185,129,0.12)]',
                  )}
                >
                  <ParticipantVideo
                    room={room}
                    identity={p.identity}
                    name={p.name}
                    mediaEpoch={mediaEpoch}
                    camOn={p.camOn}
                    getTrack={getCameraTrack}
                  />
                  <NameBadge participant={p} />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
