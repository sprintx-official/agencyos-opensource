import { Sparkles } from 'lucide-react'
import type { ContextNudgeKind, ContextNudgeMetadata } from '@agencyos/types'

const LABELS: Record<ContextNudgeKind, [string, string]> = {
  chat: ['chat', 'chats'],
  meeting: ['meeting', 'meetings'],
  doc: ['doc', 'docs'],
  file: ['file', 'files'],
}

export function isContextNudgeMessage(metadata: unknown): metadata is ContextNudgeMetadata {
  return (metadata as Partial<ContextNudgeMetadata> | null)?.kind === 'context_nudge'
}

function describe(counts: ContextNudgeMetadata['counts']): { total: number; parts: string } {
  const entries = Object.entries(counts) as [ContextNudgeKind, number][]
  let total = 0
  const parts: string[] = []
  for (const [kind, n] of entries) {
    if (!n) continue
    total += n
    parts.push(`${n} ${n === 1 ? LABELS[kind][0] : LABELS[kind][1]}`)
  }
  return { total, parts: parts.join(', ') }
}

interface ContextNudgeCardProps {
  metadata: ContextNudgeMetadata
  onAskGhazi?: () => void
}

export function ContextNudgeCard({ metadata, onAskGhazi }: ContextNudgeCardProps) {
  const { total, parts } = describe(metadata.counts)
  if (total === 0) return null

  return (
    <div
      aria-live="polite"
      className="mx-auto my-3 flex w-fit max-w-[420px] items-center gap-2.5 rounded-full border border-border bg-surface/40 px-4 py-2 text-sm"
    >
      <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-accent" aria-hidden />
      <span className="text-muted">New context added{parts ? ` — ${parts}` : ''}</span>
      {onAskGhazi && (
        <button
          type="button"
          onClick={onAskGhazi}
          className="flex shrink-0 items-center gap-1 rounded-full bg-warm px-2.5 py-1 text-xs font-medium text-ink transition hover:bg-accent hover:text-surface"
        >
          <Sparkles className="h-3 w-3" strokeWidth={2} />
          Ask Ghazi
        </button>
      )}
    </div>
  )
}
