import { useEffect, useRef, useState } from 'react'
import type { CelebrationMetadata } from '@agencyos/types'
import { CELEBRATION_PRESETS } from './celebration-presets'

interface Burst {
  key: number
  emoji: string
  x: number
  y: number
  r: number
}

function makeBurst(emojis: string[]): Burst[] {
  const count = 8 + Math.floor(Math.random() * 5) // 8..12
  return Array.from({ length: count }, (_, i) => {
    const angle = (Math.PI * 2 * i) / count + Math.random() * 0.5
    const distance = 40 + Math.random() * 40
    return {
      key: i,
      emoji: emojis[i % emojis.length]!,
      x: Math.cos(angle) * distance,
      y: Math.sin(angle) * distance - 20,
      r: (Math.random() - 0.5) * 360,
    }
  })
}

interface CelebrationCardProps {
  metadata: CelebrationMetadata
  actorName: string
}

export function isCelebrationMessage(metadata: unknown): metadata is CelebrationMetadata {
  return (metadata as Partial<CelebrationMetadata> | null)?.kind === 'celebration'
}

export function CelebrationCard({ metadata, actorName }: CelebrationCardProps) {
  const preset = CELEBRATION_PRESETS[metadata.celebrationKind]
  const [burst, setBurst] = useState<Burst[] | null>(null)
  const hasBurstRef = useRef(false)
  const rootRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    const el = rootRef.current
    if (!el || hasBurstRef.current) return
    const obs = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting && !hasBurstRef.current) {
            hasBurstRef.current = true
            setBurst(makeBurst(preset.emojis))
            obs.disconnect()
          }
        }
      },
      { threshold: 0.4 },
    )
    obs.observe(el)
    return () => obs.disconnect()
  }, [preset.emojis])

  const copy = preset.template({
    actorName,
    subjectName: metadata.subjectName,
    groupedCount: metadata.groupedCount,
  })

  return (
    <div
      ref={rootRef}
      aria-live="polite"
      className="relative mx-auto my-3 flex w-fit max-w-[320px] items-center gap-2 rounded-full border border-border bg-surface/40 px-4 py-2 text-sm"
    >
      <span aria-hidden>{preset.emojis[0]}</span>
      <span className="text-muted">{copy}</span>

      {burst && (
        <div className="pointer-events-none absolute inset-0 overflow-visible motion-reduce:hidden">
          {burst.map((b) => (
            <span
              key={b.key}
              className="absolute left-1/2 top-1/2 text-lg"
              style={{
                ['--burst-x' as any]: `${b.x}px`,
                ['--burst-y' as any]: `${b.y}px`,
                ['--burst-r' as any]: `${b.r}deg`,
                animation: 'celebration-burst 900ms cubic-bezier(0.2, 0.7, 0.2, 1) forwards',
              }}
            >
              {b.emoji}
            </span>
          ))}
        </div>
      )}
    </div>
  )
}
