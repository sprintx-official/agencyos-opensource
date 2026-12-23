import type { EnvKind } from '@agencyos/types'

export const KIND_STYLES: Record<EnvKind, { dot: string; bg: string; text: string }> = {
  PROD: { dot: 'bg-red-500', bg: 'bg-red-50', text: 'text-red-700' },
  STAGING: { dot: 'bg-amber-500', bg: 'bg-amber-50', text: 'text-amber-700' },
  DEV: { dot: 'bg-blue-500', bg: 'bg-blue-50', text: 'text-blue-700' },
  OTHER: { dot: 'bg-gray-400', bg: 'bg-gray-100', text: 'text-gray-700' },
}

export function detectEnvKind(name: string): EnvKind {
  const n = name.toLowerCase()
  if (/\bprod/.test(n)) return 'PROD'
  if (/\bstag/.test(n)) return 'STAGING'
  if (/\bdev|\blocal/.test(n)) return 'DEV'
  return 'OTHER'
}

interface VaultEnvironmentTagProps {
  name: string
  kind: EnvKind
  count?: number
  active?: boolean
  onClick?: () => void
  onContextMenu?: (e: React.MouseEvent) => void
}

export function VaultEnvironmentTag({
  name,
  kind,
  count,
  active,
  onClick,
  onContextMenu,
}: VaultEnvironmentTagProps) {
  const style = KIND_STYLES[kind]
  const interactive = !!onClick
  return (
    <button
      type="button"
      onClick={onClick}
      onContextMenu={onContextMenu}
      disabled={!interactive}
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium transition-colors ${style.bg} ${style.text} ${
        interactive ? 'cursor-pointer hover:brightness-95' : 'cursor-default'
      } ${active ? 'ring-2 ring-ink/30' : ''}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} />
      <span className="truncate max-w-[160px]">{name}</span>
      {count !== undefined && <span className="opacity-60">{count}</span>}
    </button>
  )
}
