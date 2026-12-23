import { useEffect, useRef, useState } from 'react'
import { useClickOutside } from '../../../shared/hooks/use-click-outside'
import { useDevices } from '../hooks/use-devices'
import { switchDevice } from '../hooks/use-huddle'
import { preferredAudioDeviceConstraint } from '../lib/device-constraints'
import { settleCapturedMediaStream, stopMediaStream } from '../lib/media-stream-lifecycle'
import { useHuddleStore } from '../store/huddle-store'
import { syncNoiseCancellation } from '../lib/huddle-runtime'
import { DeviceSelect, InputLevelMeter, SpeakerTestButton } from './huddle-device-controls'
import { HuddleVideoBackgroundPicker } from './huddle-video-background-picker'

interface Props {
  open: boolean
  onClose: () => void
}

export function HuddleSettingsPopover({ open, onClose }: Props) {
  const panelRef = useRef<HTMLDivElement>(null)
  const { mics, speakers, cams, selected, select } = useDevices()
  const ptt = useHuddleStore((s) => s.pttEnabled)
  const setPttEnabled = useHuddleStore((s) => s.setPttEnabled)
  const noiseCancellation = useHuddleStore((s) => s.noiseCancellationEnabled)
  const setNoiseCancellationEnabled = useHuddleStore((s) => s.setNoiseCancellationEnabled)
  const [micStream, setMicStream] = useState<MediaStream | null>(null)

  useClickOutside(panelRef, onClose)

  useEffect(() => {
    if (!open) return
    if (!navigator.mediaDevices?.getUserMedia) return
    let active = true
    let captured: MediaStream | null = null
    const constraints: MediaStreamConstraints = {
      audio: preferredAudioDeviceConstraint(selected.mic),
      video: false,
    }
    navigator.mediaDevices
      .getUserMedia(constraints)
      .then((s) => {
        captured = settleCapturedMediaStream(s, active, setMicStream)
      })
      .catch(() => {})
    return () => {
      active = false
      stopMediaStream(captured)
      setMicStream(null)
    }
  }, [open, selected.mic])

  if (!open) return null

  return (
    <div
      ref={panelRef}
      className="absolute top-full right-0 z-50 mt-2 rounded-xl border border-border bg-white shadow-xl"
      style={{ width: 304 }}
    >
      <div className="flex items-center justify-between border-b border-border px-4 pb-2 pt-3">
        <p className="text-xs font-semibold text-ink">Audio &amp; Video</p>
        <button
          type="button"
          onClick={onClose}
          className="rounded-md p-1 text-muted transition-colors hover:bg-surface hover:text-ink"
          aria-label="Close settings"
        >
          <svg
            width="12"
            height="12"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <line x1="18" y1="6" x2="6" y2="18" />
            <line x1="6" y1="6" x2="18" y2="18" />
          </svg>
        </button>
      </div>

      <div className="space-y-3 px-4 py-3">
        <div className="space-y-2">
          <DeviceSelect
            label="Microphone"
            devices={mics}
            value={selected.mic}
            onChange={(id) => {
              select('audioinput', id)
              void switchDevice('audioinput', id)
            }}
          />
          <InputLevelMeter stream={micStream} />
        </div>

        <div className="flex min-w-0 items-end gap-2">
          <div className="min-w-0 flex-1">
            <DeviceSelect
              label="Speaker"
              devices={speakers}
              value={selected.speaker}
              onChange={(id) => {
                select('audiooutput', id)
                void switchDevice('audiooutput', id)
              }}
            />
          </div>
          <SpeakerTestButton deviceId={selected.speaker} />
        </div>

        <DeviceSelect
          label="Camera"
          devices={cams}
          value={selected.cam}
          onChange={(id) => {
            select('videoinput', id)
            void switchDevice('videoinput', id)
          }}
        />

        <div className="space-y-2 border-t border-border pt-2">
          <p className="text-xs font-medium text-ink">Video background</p>
          <HuddleVideoBackgroundPicker />
        </div>

        <div className="flex items-center justify-between border-t border-border pt-1">
          <div>
            <p className="text-xs font-medium text-ink">Noise cancellation</p>
            <p className="text-[10px] text-muted">AI background cleanup</p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={noiseCancellation}
            onClick={() => {
              const next = !noiseCancellation
              setNoiseCancellationEnabled(next)
              void syncNoiseCancellation(next)
            }}
            className={`relative h-5 w-9 rounded-full transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-ink/30 ${noiseCancellation ? 'bg-ink' : 'bg-border'}`}
          >
            <span
              className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow-sm transition-transform ${noiseCancellation ? 'translate-x-4' : 'translate-x-0.5'}`}
            />
          </button>
        </div>

        <div className="flex items-center justify-between border-t border-border pt-1">
          <div>
            <p className="text-xs font-medium text-ink">Push to talk</p>
            <p className="text-[10px] text-muted">Hold Space to unmute</p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={ptt}
            onClick={() => setPttEnabled(!ptt)}
            className={`relative h-5 w-9 rounded-full transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-ink/30 ${ptt ? 'bg-ink' : 'bg-border'}`}
          >
            <span
              className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow-sm transition-transform ${ptt ? 'translate-x-4' : 'translate-x-0.5'}`}
            />
          </button>
        </div>
      </div>
    </div>
  )
}
