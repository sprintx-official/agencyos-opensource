import {
  Mic,
  MicOff,
  Video,
  VideoOff,
  Monitor,
  MonitorOff,
  Maximize2,
  Circle,
  Square,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { cn } from '@/shared/lib/utils'
import { useHuddle } from '../hooks/use-huddle'
import { useHuddleStore } from '../store/huddle-store'
import { usePushToTalk } from '../hooks/use-push-to-talk'
import { useRecordingStartedAt } from '../hooks/use-recording-started-at'
import { isHuddleLiveForMediaControls } from '../lib/huddle-reconnect'
import { canShowRecordingControl } from '../lib/huddle-recording-snapshot'
import { HuddleMicMenu } from './huddle-mic-menu'
import { HuddleLeaveControl } from './huddle-leave-control'
import { HuddleVideoBackgroundMenu } from './huddle-video-background-picker'

function ExpandButton() {
  const setExpanded = useHuddleStore((s) => s.setExpanded)
  return (
    <ControlButton onClick={() => setExpanded(true)} label="Expand huddle">
      <Maximize2 className="h-4 w-4" />
    </ControlButton>
  )
}

function ControlButton({
  onClick,
  active,
  danger,
  disabled,
  label,
  children,
}: {
  onClick: () => void
  active?: boolean
  danger?: boolean
  disabled?: boolean
  label: string
  children: React.ReactNode
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      aria-pressed={active}
      className={cn(
        'flex h-10 w-10 items-center justify-center rounded-xl transition-all duration-150 hover:scale-105 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400',
        danger
          ? 'bg-red-600 text-white hover:bg-red-500 active:bg-red-700'
          : active
            ? 'bg-white/15 text-white hover:bg-white/20'
            : 'bg-white/[0.06] text-slate-300 hover:bg-white/10 hover:text-white',
        disabled && 'cursor-not-allowed opacity-40 hover:scale-100',
      )}
    >
      {children}
    </button>
  )
}

function RecordingTimer({ startedAt }: { startedAt: number }) {
  const [elapsed, setElapsed] = useState(0)

  useEffect(() => {
    setElapsed(Math.floor((Date.now() - startedAt) / 1000))
    const id = setInterval(() => {
      setElapsed(Math.floor((Date.now() - startedAt) / 1000))
    }, 1000)
    return () => clearInterval(id)
  }, [startedAt])

  const m = Math.floor(elapsed / 60)
  const s = elapsed % 60
  return <span>{`${m}:${s.toString().padStart(2, '0')}`}</span>
}

export function HuddleControls({
  className,
  showExpand = true,
}: {
  className?: string
  showExpand?: boolean
}) {
  const {
    status,
    micOn,
    camOn,
    screenOn,
    isHuddleStarter,
    isAdmin,
    canStopRecording,
    recording,
    mediaPending,
    recordingPending,
    toggleMic,
    toggleCam,
    toggleScreenShare,
    setMicTemporarily,
    startRecording,
    stopRecording,
    leave,
    endForEveryone,
  } = useHuddle()
  const pttEnabled = useHuddleStore((s) => s.pttEnabled)
  const recStartedAt = useRecordingStartedAt()

  const isRecording = recording.status === 'recording'
  const mediaControlsEnabled = isHuddleLiveForMediaControls(status)

  usePushToTalk(pttEnabled && mediaControlsEnabled, micOn, setMicTemporarily)

  const showRecordingButton = canShowRecordingControl({
    recordingStatus: recording.status,
    isHuddleStarter,
    isAdmin,
    canStop: canStopRecording,
  })

  return (
    <div className={cn('flex items-center gap-1.5', className)}>
      <div className="relative flex items-center gap-0.5">
        <ControlButton
          onClick={toggleMic}
          active={micOn}
          disabled={!mediaControlsEnabled || mediaPending.mic}
          label={micOn ? 'Mute microphone' : 'Unmute microphone'}
        >
          {micOn ? <Mic className="h-4 w-4" /> : <MicOff className="h-4 w-4" />}
        </ControlButton>
        <HuddleMicMenu />
        {mediaControlsEnabled && !micOn && (
          <span className="absolute -bottom-5 left-1/2 -translate-x-1/2 whitespace-nowrap text-[9px] leading-none text-slate-400">
            Hold Space
          </span>
        )}
      </div>

      <div className="relative flex items-center gap-0.5">
        <ControlButton
          onClick={toggleCam}
          active={camOn}
          disabled={!mediaControlsEnabled || mediaPending.cam}
          label={camOn ? 'Turn off camera' : 'Turn on camera'}
        >
          {camOn ? <Video className="h-4 w-4" /> : <VideoOff className="h-4 w-4" />}
        </ControlButton>
        <HuddleVideoBackgroundMenu />
      </div>

      <span className="mx-1 h-6 w-px bg-white/10" />

      <ControlButton
        onClick={toggleScreenShare}
        active={screenOn}
        disabled={!mediaControlsEnabled || mediaPending.screen}
        label={screenOn ? 'Stop sharing screen' : 'Share screen'}
      >
        {screenOn ? <MonitorOff className="h-4 w-4" /> : <Monitor className="h-4 w-4" />}
      </ControlButton>

      {showRecordingButton && (
        <button
          data-manage="conversations"
          onClick={() => void (isRecording ? stopRecording() : startRecording())}
          disabled={!mediaControlsEnabled || recordingPending}
          aria-label={isRecording ? 'Stop recording' : 'Start recording'}
          className={cn(
            'flex h-10 items-center gap-1.5 rounded-xl px-3 text-xs font-medium transition-all duration-150 hover:scale-105 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400',
            isRecording
              ? 'bg-red-600/20 text-red-400 hover:bg-red-600/30'
              : 'bg-white/[0.06] text-slate-300 hover:bg-white/10 hover:text-white',
            recordingPending && 'cursor-not-allowed opacity-50 hover:scale-100',
          )}
        >
          {isRecording ? (
            <>
              <span className="relative flex size-2 shrink-0">
                <span className="absolute inline-flex size-full animate-ping rounded-full bg-red-400 opacity-75" />
                <span className="relative inline-flex size-2 rounded-full bg-red-500" />
              </span>
              <Square className="h-3 w-3" />
              {recStartedAt !== null && <RecordingTimer startedAt={recStartedAt} />}
            </>
          ) : (
            <>
              <Circle className="h-3 w-3 fill-red-500 text-red-500" />
              Record
            </>
          )}
        </button>
      )}

      {showExpand && <ExpandButton />}

      <span className="mx-1 h-6 w-px bg-white/10" />

      <HuddleLeaveControl
        onLeave={() => void leave()}
        onEndForEveryone={() => void endForEveryone()}
        canEndForEveryone={isHuddleStarter || isAdmin}
      />
    </div>
  )
}
