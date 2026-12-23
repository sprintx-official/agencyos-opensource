import { Volume2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { SelectMenu } from '@/shared/components/select-menu'
import { cn } from '@/shared/lib/utils'
import { createOptionalAudioContext } from '../lib/audio-context'
import { playSpeakerTestTone } from '../lib/speaker-test'

export function InputLevelMeter({ stream }: { stream: MediaStream | null }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const animRef = useRef<number>(0)

  useEffect(() => {
    if (!stream) return
    const ctx = createOptionalAudioContext()
    if (!ctx) return

    let src: MediaStreamAudioSourceNode
    let analyser: AnalyserNode
    try {
      src = ctx.createMediaStreamSource(stream)
      analyser = ctx.createAnalyser()
    } catch {
      void ctx.close().catch(() => {})
      return
    }

    analyser.fftSize = 256
    src.connect(analyser)
    const buf = new Uint8Array(analyser.frequencyBinCount)

    function draw() {
      analyser.getByteFrequencyData(buf)
      const avg = buf.reduce((a, b) => a + b, 0) / buf.length
      const level = Math.min(avg / 128, 1)

      const canvas = canvasRef.current
      if (canvas) {
        const c = canvas.getContext('2d')
        if (c) {
          c.clearRect(0, 0, canvas.width, canvas.height)
          const w = canvas.width * level
          const grad = c.createLinearGradient(0, 0, canvas.width, 0)
          grad.addColorStop(0, '#22c55e')
          grad.addColorStop(0.7, '#22c55e')
          grad.addColorStop(1, '#ef4444')
          c.fillStyle = grad
          c.beginPath()
          c.roundRect(0, 0, w, canvas.height, 2)
          c.fill()
        }
      }
      animRef.current = requestAnimationFrame(draw)
    }

    animRef.current = requestAnimationFrame(draw)

    return () => {
      cancelAnimationFrame(animRef.current)
      src.disconnect()
      ctx.close()
    }
  }, [stream])

  return <canvas ref={canvasRef} width={160} height={6} className="h-1.5 w-full rounded-full" />
}

export function DeviceSelect({
  label,
  devices,
  value,
  onChange,
  variant = 'light',
}: {
  label: string
  devices: { deviceId: string; label: string }[]
  value: string
  onChange: (id: string) => void
  variant?: 'light' | 'dark'
}) {
  const dark = variant === 'dark'
  return (
    <div className="space-y-1">
      <p
        className={`text-[10px] font-medium uppercase tracking-wider ${dark ? 'text-white/40' : 'text-muted'}`}
      >
        {label}
      </p>
      <SelectMenu
        value={value}
        onChange={onChange}
        options={devices.map((d) => ({ value: d.deviceId, label: d.label }))}
        ariaLabel={label}
        placeholder="No devices found"
        className={
          dark
            ? 'w-full !min-w-0 !rounded-lg !border-white/10 !bg-white/[0.04] !px-2.5 !py-1.5 !text-xs !text-white/90'
            : 'w-full !min-w-0 !px-2.5 !py-1.5 !text-xs'
        }
      />
    </div>
  )
}

export function SpeakerTestButton({
  deviceId,
  variant = 'light',
}: {
  deviceId: string
  variant?: 'light' | 'dark'
}) {
  const [testing, setTesting] = useState(false)
  const dark = variant === 'dark'

  async function handleTestSpeaker() {
    if (testing) return
    setTesting(true)
    try {
      const result = await playSpeakerTestTone({ deviceId })
      if (deviceId && !result.routedToSelectedDevice) {
        toast.warning('Played through the browser default speaker')
      }
    } catch {
      toast.error('Could not play speaker test')
    } finally {
      setTesting(false)
    }
  }

  return (
    <button
      type="button"
      onClick={() => void handleTestSpeaker()}
      disabled={testing}
      aria-label="Test speaker"
      title="Test speaker"
      className={cn(
        'flex h-[34px] w-9 shrink-0 items-center justify-center rounded-lg border text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 disabled:cursor-not-allowed disabled:opacity-50',
        dark
          ? 'border-white/10 bg-white/[0.04] text-white/75 hover:bg-white/10 hover:text-white focus-visible:ring-white/20'
          : 'border-border bg-surface text-muted hover:bg-muted/10 hover:text-ink focus-visible:ring-ink/20',
      )}
    >
      <Volume2 className={cn('h-3.5 w-3.5', testing && 'animate-pulse')} />
    </button>
  )
}
