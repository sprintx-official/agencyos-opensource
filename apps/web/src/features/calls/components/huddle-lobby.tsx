import { Modal } from '@/shared/components/modal'
import { useEffect, useRef, useState } from 'react'
import { Mic, MicOff, Video, VideoOff } from 'lucide-react'
import { cn } from '@/shared/lib/utils'
import { useDevices } from '../hooks/use-devices'
import { createPreviewMediaConstraints, hasRequestedMedia } from '../lib/device-constraints'
import { openHuddleWindowOrPrompt } from '../lib/huddle-window-open'
import { getLobbyMediaFallbackLabel } from '../lib/lobby-media-state'
import { settleCapturedMediaStream, stopMediaStream } from '../lib/media-stream-lifecycle'
import { useHuddleStore } from '../store/huddle-store'
import { DeviceSelect, InputLevelMeter, SpeakerTestButton } from './huddle-device-controls'

export function HuddleLobby() {
  const lobby = useHuddleStore((s) => s.lobby)
  const clearLobby = useHuddleStore((s) => s.clearLobby)
  const { mics, speakers, cams, selected, select } = useDevices()

  const [micOn, setMicOn] = useState(true)
  const [camOn, setCamOn] = useState(false)
  const [mediaErrorName, setMediaErrorName] = useState<string | null>(null)
  const [stream, setStream] = useState<MediaStream | null>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const denied = mediaErrorName !== null

  useEffect(() => {
    if (!lobby) return
    if (!navigator.mediaDevices?.getUserMedia) {
      setMediaErrorName('unsupported')
      return
    }
    let active = true
    let captured: MediaStream | null = null

    const constraints = createPreviewMediaConstraints({ micOn, camOn, selected })

    if (!hasRequestedMedia(constraints)) {
      setStream(null)
      setMediaErrorName(null)
      return
    }

    navigator.mediaDevices
      .getUserMedia(constraints)
      .then((s) => {
        captured = settleCapturedMediaStream(s, active, setStream)
        if (!captured) return
        setMediaErrorName(null)
      })
      .catch((err: unknown) => {
        if (active) {
          setStream(null)
          setMediaErrorName(err instanceof DOMException ? err.name : 'unknown')
        }
      })

    return () => {
      active = false
      stopMediaStream(captured)
    }
  }, [lobby, selected.mic, selected.cam, micOn, camOn])

  useEffect(() => {
    const el = videoRef.current
    if (!el) return
    const videoTrack = stream?.getVideoTracks()[0]
    if (camOn && videoTrack) {
      el.srcObject = stream
    } else {
      el.srcObject = null
    }
  }, [stream, camOn])

  useEffect(() => {
    return () => {
      setStream(null)
    }
  }, [])

  if (!lobby) return null

  const conversationId = lobby.conversationId
  const huddleId = lobby.huddleId
  const fallbackLabel = getLobbyMediaFallbackLabel({
    camOn,
    micOn,
    hasCamera: cams.length > 0,
    hasMicrophone: mics.length > 0,
    mediaErrorName,
  })

  function handleJoin() {
    stopMediaStream(stream)
    openHuddleWindowOrPrompt({
      conversationId,
      huddleId,
      micEnabled: micOn,
      camEnabled: camOn,
      deviceIds: { mic: selected.mic, speaker: selected.speaker, cam: selected.cam },
    })
    clearLobby()
  }

  function handleCancel() {
    clearLobby()
  }

  return (
    <Modal
      open
      onClose={clearLobby}
      ariaLabel="Join huddle"
      unstyled
      className="fixed inset-0 z-[9998] flex items-center justify-center bg-black/60 backdrop-blur-sm"
    >
      <div className="w-[min(480px,92vw)] overflow-hidden rounded-2xl border border-white/[0.08] bg-[#18181b] shadow-[0_16px_60px_rgba(0,0,0,0.6)]">
        <div className="border-b border-white/[0.06] px-5 py-3">
          <p className="text-sm font-medium text-white/80">Ready to join?</p>
        </div>

        <div className="space-y-4 p-5">
          <div className="relative flex aspect-video items-center justify-center overflow-hidden rounded-xl bg-zinc-900">
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className={cn(
                'h-full w-full -scale-x-100 object-cover',
                camOn && !denied ? 'block' : 'hidden',
              )}
            />
            {(!camOn || denied) && (
              <div className="flex flex-col items-center gap-2 text-white/40">
                <VideoOff className="h-8 w-8" />
                <span className="text-xs">{fallbackLabel}</span>
              </div>
            )}
          </div>

          <div className="flex items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => setMicOn((v) => !v)}
              aria-pressed={micOn}
              aria-label={micOn ? 'Mute microphone' : 'Unmute microphone'}
              className={cn(
                'flex h-10 w-10 items-center justify-center rounded-full transition-colors',
                micOn
                  ? 'bg-white/10 text-white hover:bg-white/15'
                  : 'bg-red-600 text-white hover:bg-red-500',
              )}
            >
              {micOn ? <Mic className="h-4 w-4" /> : <MicOff className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={() => setCamOn((v) => !v)}
              aria-pressed={camOn}
              aria-label={camOn ? 'Turn off camera' : 'Turn on camera'}
              className={cn(
                'flex h-10 w-10 items-center justify-center rounded-full transition-colors',
                camOn
                  ? 'bg-white/10 text-white hover:bg-white/15'
                  : 'bg-red-600 text-white hover:bg-red-500',
              )}
            >
              {camOn ? <Video className="h-4 w-4" /> : <VideoOff className="h-4 w-4" />}
            </button>
          </div>

          <div className="space-y-2">
            <DeviceSelect
              label="Microphone"
              devices={mics}
              value={selected.mic}
              onChange={(id) => select('audioinput', id)}
              variant="dark"
            />
            <InputLevelMeter stream={micOn && !denied ? stream : null} />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <DeviceSelect
              label="Camera"
              devices={cams}
              value={selected.cam}
              onChange={(id) => select('videoinput', id)}
              variant="dark"
            />
            <div className="flex min-w-0 items-end gap-2">
              <div className="min-w-0 flex-1">
                <DeviceSelect
                  label="Speaker"
                  devices={speakers}
                  value={selected.speaker}
                  onChange={(id) => select('audiooutput', id)}
                  variant="dark"
                />
              </div>
              <SpeakerTestButton deviceId={selected.speaker} variant="dark" />
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-white/[0.06] px-5 py-3">
          <button
            type="button"
            onClick={handleCancel}
            className="rounded-lg px-3 py-1.5 text-xs font-medium text-white/50 transition-colors hover:bg-white/[0.06] hover:text-white/80"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleJoin}
            className="rounded-lg bg-red-500 px-4 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-red-400 active:bg-red-600"
          >
            Join now
          </button>
        </div>
      </div>
    </Modal>
  )
}
