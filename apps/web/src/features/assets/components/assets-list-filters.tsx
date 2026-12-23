import { useMemo } from 'react'
import { UserAvatar } from '@/shared/components/user-avatar'
import { useActiveUsers } from '../api'
import type { AssetStatus, AssetType } from '../types'
import { ASSET_TYPE_ORDER, STATUS_DOT, STATUS_LABEL, assetTypeLabel } from './asset-helpers'
import { AssetFilterPopover, type FilterOption } from './asset-filter-popover'
import { AssetTypeIcon } from './asset-type-icon'

export interface AssetsListFilters {
  value: {
    status?: AssetStatus
    type?: AssetType
    assigneeId?: string
    q?: string
  }
}

interface Props {
  value: AssetsListFilters['value']
  onChange: (v: AssetsListFilters['value']) => void
  hideStatus?: boolean
  assetTypes?: AssetType[]
}

const STATUS_OPTIONS: AssetStatus[] = ['AVAILABLE', 'ASSIGNED', 'IN_REPAIR']

function SearchIcon() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle cx="11" cy="11" r="7" />
      <path d="M21 21l-4-4" />
    </svg>
  )
}

export function AssetsListFilters({ value, onChange, hideStatus, assetTypes = [] }: Props) {
  const { data: users } = useActiveUsers()

  const set = (patch: Partial<AssetsListFilters['value']>) => onChange({ ...value, ...patch })

  const statusOptions: FilterOption[] = STATUS_OPTIONS.map((s) => ({
    value: s,
    label: STATUS_LABEL[s],
    icon: <span className={`w-2 h-2 rounded-full ${STATUS_DOT[s]}`} />,
  }))

  const knownTypes = useMemo(
    () => Array.from(new Set([...ASSET_TYPE_ORDER, ...assetTypes])).filter(Boolean),
    [assetTypes],
  )

  const typeOptions: FilterOption[] = knownTypes.map((t) => ({
    value: t,
    label: assetTypeLabel(t),
    icon: <AssetTypeIcon type={t} className="w-3.5 h-3.5" />,
  }))

  const assigneeOptions: FilterOption[] = useMemo(
    () =>
      (users ?? [])
        .filter((u) => u.role !== 'CLIENT')
        .map((u) => ({
          value: u.id,
          label: `${u.firstName} ${u.lastName}`,
          icon: <UserAvatar name={`${u.firstName} ${u.lastName}`} src={u.avatarUrl} size="xs" />,
        })),
    [users],
  )

  return (
    <div className="flex items-center gap-2 flex-wrap">
      <div className="relative">
        <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted/70 pointer-events-none">
          <SearchIcon />
        </span>
        <input
          value={value.q ?? ''}
          onChange={(e) => set({ q: e.target.value || undefined })}
          placeholder="Search name or serial…"
          className="h-8 w-56 sm:w-64 pl-8 pr-3 text-xs rounded-md border border-border bg-white text-ink placeholder:text-muted/70 focus:outline-none focus:ring-1 focus:ring-accent"
        />
      </div>

      {!hideStatus && (
        <AssetFilterPopover
          label="Status"
          allLabel="Any status"
          options={statusOptions}
          value={value.status}
          onChange={(v) => set({ status: v as AssetStatus | undefined })}
        />
      )}

      <AssetFilterPopover
        label="Type"
        allLabel="All types"
        options={typeOptions}
        value={value.type}
        onChange={(v) => set({ type: v as AssetType | undefined })}
        searchable
        searchPlaceholder="Search types…"
      />

      <AssetFilterPopover
        label="Assignee"
        allLabel="Anyone"
        options={assigneeOptions}
        value={value.assigneeId}
        onChange={(v) => set({ assigneeId: v })}
        searchable
        searchPlaceholder="Search teammates…"
      />
    </div>
  )
}
