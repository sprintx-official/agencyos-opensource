import { Pause, Play } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import {
  audioProgressPercent,
  buildWaveformPeaks,
  formatAudioTime,
} from './voice-message-player-utils'

interface VoiceMessagePlayerProps {
  src: string
  fileName: string
}

const WAVEFORM_BAR_COUNT = 40

type AudioContextWindow = Window & typeof globalThis & { webkitAudioContext?: typeof AudioContext }

function finiteDuration(audio: HTMLAudioElement): number {
  return Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : 0
}

export function VoiceMessagePlayer({ src, fileName }: VoiceMessagePlayerProps) {
  const audioRef = useRef<HTMLAudioElement>(null)
  const animationFrameRef = useRef<number | null>(null)
  const durationProbeRef = useRef(false)
  const [playing, setPlaying] = useState(false)
  const [currentTime, setCurrentTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [waveform, setWaveform] = useState<number[] | null>(null)

  useEffect(() => {
    const AudioContextCtor =
      window.AudioContext || (window as AudioContextWindow).webkitAudioContext
    if (!AudioContextCtor) return

    const controller = new AbortController()
    const context = new AudioContextCtor()
    void fetch(src, { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error('Could not load waveform')
        return response.arrayBuffer()
      })
      .then((buffer) => context.decodeAudioData(buffer))
      .then((decoded) => {
        if (!controller.signal.aborted) {
          setWaveform(buildWaveformPeaks(decoded.getChannelData(0), WAVEFORM_BAR_COUNT))
        }
      })
      .catch(() => undefined)
      .finally(() => void context.close())

    return () => controller.abort()
  }, [src])

  useEffect(() => {
    if (!playing) return
    const updateProgress = () => {
      if (audioRef.current) setCurrentTime(audioRef.current.currentTime)
      animationFrameRef.current = requestAnimationFrame(updateProgress)
    }
    animationFrameRef.current = requestAnimationFrame(updateProgress)
    return () => {
      if (animationFrameRef.current !== null) {
        cancelAnimationFrame(animationFrameRef.current)
        animationFrameRef.current = null
      }
    }
  }, [playing])

  function syncDuration() {
    const audio = audioRef.current
    if (!audio) return
    const resolvedDuration = finiteDuration(audio)
    if (resolvedDuration) {
      setDuration(resolvedDuration)
      if (durationProbeRef.current) {
        durationProbeRef.current = false
        audio.currentTime = 0
        setCurrentTime(0)
      }
      return
    }
    if (audio.duration === Number.POSITIVE_INFINITY && !durationProbeRef.current) {
      durationProbeRef.current = true
      try {
        audio.currentTime = Number.MAX_SAFE_INTEGER
      } catch {
        durationProbeRef.current = false
      }
    }
  }

  async function togglePlayback() {
    const audio = audioRef.current
    if (!audio) return
    if (playing) {
      audio.pause()
      return
    }
    try {
      await audio.play()
    } catch {
      setPlaying(false)
    }
  }

  function seek(percent: number) {
    const audio = audioRef.current
    if (!audio || duration <= 0) return
    const nextTime = (Math.min(100, Math.max(0, percent)) / 100) * duration
    audio.currentTime = nextTime
    setCurrentTime(nextTime)
  }

  const progress = audioProgressPercent(currentTime, duration)
  return (
    <div
      className="mt-1.5 w-[320px] max-w-full rounded-2xl border border-border/70 bg-surface px-3 py-2.5 shadow-sm"
      aria-label={`Voice message: ${fileName}`}
    >
      <audio
        ref={audioRef}
        src={src}
        preload="metadata"
        onLoadedMetadata={syncDuration}
        onDurationChange={syncDuration}
        onTimeUpdate={(event) => setCurrentTime(event.currentTarget.currentTime)}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={(event) => {
          event.currentTarget.currentTime = 0
          setCurrentTime(0)
          setPlaying(false)
        }}
      />
      <div className="flex items-start gap-2.5">
        <button
          type="button"
          aria-label={playing ? 'Pause voice message' : 'Play voice message'}
          onClick={() => void togglePlayback()}
          className="-mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent text-white transition-colors hover:bg-accent/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
        >
          {playing ? (
            <Pause className="h-4 w-4" fill="currentColor" />
          ) : (
            <Play className="h-4 w-4 translate-x-px" fill="currentColor" />
          )}
        </button>
        <div className="min-w-0 flex-1">
          <div className="relative flex h-8 items-center gap-1.5">
            <span className="mr-0.5 h-2.5 w-2.5 shrink-0 rounded-full bg-accent" />
            {waveform ? (
              <div
                className="relative flex h-full min-w-0 flex-1 items-center"
                data-waveform="bars"
              >
                <div className="flex h-full w-full items-center gap-[2px]">
                  {waveform.map((peak, index) => (
                    <span
                      key={index}
                      className="min-w-0 flex-1 rounded-full bg-muted/55"
                      style={{ height: `${Math.max(22, peak * 100)}%` }}
                    />
                  ))}
                </div>
                <div
                  className="absolute inset-0 flex items-center gap-[2px] will-change-[clip-path]"
                  data-waveform-fill
                  style={{ clipPath: `inset(0 ${100 - progress}% 0 0)` }}
                >
                  {waveform.map((peak, index) => (
                    <span
                      key={index}
                      className="min-w-0 flex-1 rounded-full bg-accent"
                      style={{ height: `${Math.max(22, peak * 100)}%` }}
                    />
                  ))}
                </div>
              </div>
            ) : (
              <span
                className="h-1 flex-1 overflow-hidden rounded-full bg-muted/35"
                data-waveform="progress"
              >
                <span
                  className="block h-full rounded-full bg-accent"
                  style={{ width: `${progress}%` }}
                />
              </span>
            )}
            <input
              type="range"
              role="slider"
              min="0"
              max="100"
              step="0.1"
              value={progress}
              aria-label="Seek voice message"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(progress)}
              onInput={(event) => seek(Number(event.currentTarget.value))}
              className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
            />
          </div>
          <div className="mt-0.5 flex items-center justify-between text-[11px] tabular-nums text-muted">
            <span>{formatAudioTime(currentTime)}</span>
            <span>{formatAudioTime(duration)}</span>
          </div>
        </div>
      </div>
    </div>
  )
}
