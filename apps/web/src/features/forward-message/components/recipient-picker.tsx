import { useMemo } from 'react'
import { FORWARD_MESSAGE_MAX_TARGETS } from '@agencyos/validation'
import type { ForwardTarget, ForwardTargetKind } from '../hooks/use-forward-targets'

interface RecipientPickerProps {
  targets: ForwardTarget[]
  isLoading: boolean
  error?: unknown
  onRetry?: () => void
  selected: ForwardTarget[]
  onChange: (next: ForwardTarget[]) => void
  search: string
  onSearchChange: (next: string) => void
}

const GROUP_ORDER: ForwardTargetKind[] = ['direct', 'channel', 'project']
const GROUP_LABEL: Record<ForwardTargetKind, string> = {
  direct: 'Direct messages',
  channel: 'Channels',
  project: 'Projects',
}

export function RecipientPicker({
  targets,
  isLoading,
  error,
  onRetry,
  selected,
  onChange,
  search,
  onSearchChange,
}: RecipientPickerProps) {
  const selectedIds = useMemo(() => new Set(selected.map((s) => s.id)), [selected])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    const list = q
      ? targets.filter(
          (t) =>
            t.label.toLowerCase().includes(q) || (t.sublabel?.toLowerCase().includes(q) ?? false),
        )
      : targets

    const groups: Record<ForwardTargetKind, ForwardTarget[]> = {
      direct: [],
      channel: [],
      project: [],
    }
    for (const t of list) groups[t.kind].push(t)
    return groups
  }, [targets, search])

  const atCap = selected.length >= FORWARD_MESSAGE_MAX_TARGETS

  function toggle(t: ForwardTarget) {
    if (selectedIds.has(t.id)) {
      onChange(selected.filter((s) => s.id !== t.id))
    } else if (!atCap) {
      onChange([...selected, t])
    }
  }

  function remove(id: string) {
    onChange(selected.filter((s) => s.id !== id))
  }

  return (
    <div className="space-y-3">
      <div>
        <label className="text-[11px] font-medium uppercase tracking-wider text-muted">
          Add recipients <span className="text-red-500">*</span>
        </label>
        <div className="mt-1.5 min-h-[44px] rounded-lg border border-border bg-white px-2 py-1.5 flex flex-wrap gap-1.5 items-center">
          {selected.map((s) => (
            <span
              key={s.id}
              className="inline-flex items-center gap-1 rounded-full bg-warm px-2 py-0.5 text-[12px] text-ink"
            >
              <KindIcon kind={s.kind} />
              {s.label}
              <button
                type="button"
                onClick={() => remove(s.id)}
                aria-label={`Remove ${s.label}`}
                className="text-muted hover:text-ink"
              >
                <svg
                  className="w-3 h-3"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  viewBox="0 0 24 24"
                >
                  <path d="M18 6L6 18M6 6l12 12" strokeLinecap="round" />
                </svg>
              </button>
            </span>
          ))}
          <input
            type="text"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={selected.length === 0 ? 'Search projects, channels, people' : ''}
            className="flex-1 min-w-[140px] bg-transparent text-[13px] text-ink placeholder:text-muted focus:outline-none px-1"
          />
        </div>
        {atCap && (
          <p className="mt-1 text-[11px] text-amber-600">
            Maximum {FORWARD_MESSAGE_MAX_TARGETS} recipients
          </p>
        )}
      </div>

      <div className="max-h-[280px] overflow-y-auto rounded-lg border border-border bg-white">
        {isLoading ? (
          <div className="px-3 py-6 text-center text-[12px] text-muted">Loading conversations…</div>
        ) : error ? (
          <div className="px-3 py-6 text-center text-[12px] text-muted space-y-2">
            <p>Couldn’t load conversations.</p>
            {onRetry && (
              <button
                type="button"
                onClick={onRetry}
                className="text-[12px] underline text-ink hover:text-accent"
              >
                Retry
              </button>
            )}
          </div>
        ) : (
          GROUP_ORDER.map((kind) => {
            const items = filtered[kind]
            if (items.length === 0) return null
            return (
              <div key={kind}>
                <p className="px-3 pt-2 pb-1 text-[10px] font-medium uppercase tracking-wider text-muted">
                  {GROUP_LABEL[kind]}
                </p>
                {items.map((t) => {
                  const isSelected = selectedIds.has(t.id)
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => toggle(t)}
                      disabled={!isSelected && atCap}
                      className={`w-full flex items-center gap-2.5 px-3 py-2 text-left text-[13px] transition-colors ${
                        isSelected ? 'bg-warm' : 'hover:bg-surface'
                      } ${!isSelected && atCap ? 'opacity-40 cursor-not-allowed' : ''}`}
                    >
                      <KindIcon kind={t.kind} />
                      <span className="flex-1 min-w-0 truncate">
                        {t.label}
                        {t.sublabel && (
                          <span className="ml-1.5 text-[11px] text-muted">{t.sublabel}</span>
                        )}
                      </span>
                      {isSelected && (
                        <svg
                          className="w-4 h-4 text-accent"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2.5"
                          viewBox="0 0 24 24"
                        >
                          <polyline points="20 6 9 17 4 12" />
                        </svg>
                      )}
                    </button>
                  )
                })}
              </div>
            )
          })
        )}
        {!isLoading && !error && GROUP_ORDER.every((k) => filtered[k].length === 0) && (
          <div className="px-3 py-6 text-center text-[12px] text-muted">
            {search.trim() ? 'No matches' : 'You have no other conversations to forward to.'}
          </div>
        )}
      </div>
    </div>
  )
}

function KindIcon({ kind }: { kind: ForwardTargetKind }) {
  if (kind === 'direct') {
    return (
      <svg
        className="w-3.5 h-3.5 text-muted shrink-0"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        viewBox="0 0 24 24"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M16 14a4 4 0 10-8 0M12 11a3 3 0 100-6 3 3 0 000 6zM4 21v-1a4 4 0 014-4h8a4 4 0 014 4v1"
        />
      </svg>
    )
  }
  if (kind === 'channel') {
    return (
      <span className="text-muted text-[14px] leading-none w-3.5 shrink-0 text-center" aria-hidden>
        #
      </span>
    )
  }
  return (
    <svg
      className="w-3.5 h-3.5 text-muted shrink-0"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      viewBox="0 0 24 24"
    >
      <path strokeLinecap="round" strokeLinejoin="round" d="M3 7h18M3 12h18M3 17h18" />
    </svg>
  )
}
