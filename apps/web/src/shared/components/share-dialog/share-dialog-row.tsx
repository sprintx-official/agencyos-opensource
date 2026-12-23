import { UserAvatar } from '@/shared/components/user-avatar'
import { ShareRoleMenu } from './share-role-menu'
import type { RoleOption } from './share-dialog-types'

export interface ShareRow {
  userId: string
  name: string
  email?: string
  avatarUrl?: string | null
  level?: string
  locked: boolean
  isMember: boolean
  hasAccess: boolean
  badge?: string
  implicitAccess?: string
  accessLabel?: string
}

interface ShareDialogRowProps {
  row: ShareRow
  levels?: RoleOption[]
  level: string
  canChangeLevel: boolean
  readOnly?: boolean
  showEmail?: boolean
  onLevelChange: (value: string) => void
  onToggle: () => void
}

export function ShareToggle({
  checked,
  locked,
  lockedReason,
  label,
  onClick,
}: {
  checked: boolean
  locked?: boolean
  lockedReason?: string
  label: string
  onClick: () => void
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      aria-disabled={locked || undefined}
      title={locked ? lockedReason : undefined}
      onClick={() => {
        if (!locked) onClick()
      }}
      className={`relative inline-flex h-4 w-7 shrink-0 items-center rounded-full transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/40 focus-visible:ring-offset-2 ${checked ? 'bg-accent' : 'bg-black/20 hover:bg-black/30'} ${locked ? 'cursor-not-allowed' : 'cursor-pointer'}`}
    >
      <span
        className={`inline-block h-3 w-3 rounded-full bg-white shadow-sm transition-transform duration-200 ${checked ? 'translate-x-3.5' : 'translate-x-0.5'}`}
      />
    </button>
  )
}

export function ShareDialogRow({
  row,
  levels,
  level,
  canChangeLevel,
  readOnly,
  showEmail,
  onLevelChange,
  onToggle,
}: ShareDialogRowProps) {
  const badge = row.locked ? 'You' : row.badge
  return (
    <div
      data-candidate-row
      className="group flex h-10 items-center gap-2.5 rounded-lg px-2 transition-colors hover:bg-black/[0.04]"
    >
      <span className="flex shrink-0">
        <UserAvatar name={row.name} src={row.avatarUrl} userId={row.userId} size="sm" />
      </span>
      <span className="flex min-w-0 flex-1 items-center gap-2">
        <span
          title={row.email}
          className={`truncate text-sm font-medium ${showEmail ? 'max-w-[55%] shrink-0' : ''} ${row.hasAccess ? 'text-ink' : 'text-ink/80'}`}
        >
          {row.name}
        </span>
        {badge && (
          <span className="shrink-0 rounded-[5px] bg-tag-purple px-1.5 py-0.5 text-[10px] font-medium leading-none text-tag-purple-text">
            {badge}
          </span>
        )}
        {showEmail && row.email && (
          <span className="min-w-0 truncate text-xs text-muted/80">{row.email}</span>
        )}
      </span>
      {levels && row.accessLabel && !row.isMember ? (
        <span className="shrink-0 px-2 text-xs font-medium text-muted/70">{row.accessLabel}</span>
      ) : (
        levels && (
          <ShareRoleMenu
            value={level}
            options={levels}
            onChange={onLevelChange}
            readOnly={!canChangeLevel}
            quiet={!row.isMember}
            ariaLabel={`Access level for ${row.name}`}
          />
        )
      )}
      <ShareToggle
        checked={row.hasAccess}
        locked={row.locked || !!row.implicitAccess || readOnly}
        lockedReason={
          row.locked
            ? "You can't remove yourself"
            : (row.implicitAccess ??
              (readOnly ? 'Only member managers can change access' : undefined))
        }
        label={`${row.hasAccess ? 'Remove' : 'Add'} ${row.name}`}
        onClick={onToggle}
      />
    </div>
  )
}
