import type { AccountLink, LinkKind } from '@agencyos/types'
import { SelectMenu } from '@/shared/components/select-menu'

const KIND_BADGE: Record<LinkKind, { label: string; bg: string; text: string }> = {
  linkedin: { label: 'in/', bg: 'bg-blue-50', text: 'text-blue-700' },
  website: { label: 'site', bg: 'bg-teal-50', text: 'text-teal-700' },
  twitter: { label: 'x', bg: 'bg-gray-100', text: 'text-gray-700' },
  portfolio: { label: 'pf', bg: 'bg-purple-50', text: 'text-purple-700' },
  email: { label: '@', bg: 'bg-amber-50', text: 'text-amber-700' },
  other: { label: '•', bg: 'bg-gray-100', text: 'text-gray-600' },
}

const KIND_OPTIONS = Object.keys(KIND_BADGE).map((k) => ({ value: k, label: k }))

const HANDLE_PREFIX: Record<string, string> = {
  UPWORK: 'up',
  FIVERR: 'fi',
  LINKEDIN: 'in',
  SLACK: 'sl',
}

const HANDLE_STYLE: Record<string, string> = {
  UPWORK: 'bg-green-50 text-green-700',
  FIVERR: 'bg-purple-50 text-purple-700',
  LINKEDIN: 'bg-blue-50 text-blue-700',
}

interface ReachLinksInlineProps {
  links: AccountLink[] | null | undefined
  source?: string | null
  handles?: { platform: string; handle: string }[]
  maxVisible?: number
}

export function ReachLinksInline({ links, handles, maxVisible = 3 }: ReachLinksInlineProps) {
  type Chip = { key: string; label: string; style: string; href?: string }

  const chips: Chip[] = []

  for (const h of handles ?? []) {
    const prefix = HANDLE_PREFIX[h.platform] ?? h.platform.slice(0, 2).toLowerCase()
    const style = HANDLE_STYLE[h.platform] ?? 'bg-gray-100 text-gray-600'
    chips.push({ key: `handle-${h.platform}`, label: `${prefix}/${h.handle}`, style })
  }

  for (const l of links ?? []) {
    const b = KIND_BADGE[l.kind]
    chips.push({
      key: `link-${l.url}`,
      label: b.label,
      style: `${b.bg} ${b.text}`,
      href: normalizeHref(l),
    })
  }

  if (chips.length === 0) return <span className="text-[11px] text-muted">—</span>

  const visible = chips.slice(0, maxVisible)
  const hidden = chips.length - visible.length

  return (
    <div className="flex items-center gap-1.5 flex-wrap">
      {visible.map((chip) =>
        chip.href ? (
          <a
            key={chip.key}
            href={chip.href}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${chip.style} hover:opacity-80`}
          >
            {chip.label}
          </a>
        ) : (
          <span
            key={chip.key}
            className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${chip.style}`}
          >
            {chip.label}
          </span>
        ),
      )}
      {hidden > 0 && <span className="text-[10px] text-muted">+{hidden}</span>}
    </div>
  )
}

export function ReachLinksRepeater({
  links,
  onChange,
}: {
  links: AccountLink[]
  onChange: (next: AccountLink[]) => void
}) {
  function update(idx: number, patch: Partial<AccountLink>) {
    onChange(links.map((l, i) => (i === idx ? { ...l, ...patch } : l)))
  }
  function remove(idx: number) {
    onChange(links.filter((_, i) => i !== idx))
  }
  function add() {
    onChange([...links, { id: crypto.randomUUID(), kind: 'website', url: '' }])
  }
  return (
    <div className="space-y-2">
      {links.map((l, i) => (
        <div
          key={l.id ?? `${l.kind}-${l.url}-${i}`}
          className="flex items-center gap-2 border border-border rounded-lg px-2 py-1.5 bg-white"
        >
          <SelectMenu
            ariaLabel="Link kind"
            value={l.kind}
            options={KIND_OPTIONS}
            onChange={(v) => update(i, { kind: v as LinkKind })}
            className="!min-w-0 !border-0 !bg-transparent !px-1 !py-0 text-xs"
          />
          <input
            value={l.url}
            onChange={(e) => update(i, { url: e.target.value })}
            placeholder="URL or email"
            className="flex-1 text-sm bg-transparent outline-none"
          />
          <button
            type="button"
            onClick={() => remove(i)}
            className="text-xs text-muted hover:text-ink"
            aria-label="Remove link"
          >
            ×
          </button>
        </div>
      ))}
      <button
        type="button"
        onClick={add}
        className="text-xs px-3 py-1 rounded-full border border-border text-ink hover:bg-warm"
      >
        + Add link
      </button>
    </div>
  )
}

function normalizeHref(l: AccountLink): string {
  if (l.kind === 'email') {
    return l.url.startsWith('mailto:') ? l.url : `mailto:${l.url}`
  }
  return /^https?:\/\//.test(l.url) ? l.url : `https://${l.url}`
}
