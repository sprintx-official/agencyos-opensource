import { useEffect, useRef, useState } from 'react'
import { Pencil, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { useClampToViewport } from '@/shared/hooks/use-clamp-to-viewport'
import { useClickOutside } from '@/shared/hooks/use-click-outside'
import { ConfirmModal } from '@/shared/components/checklist'
import { extractErrorMessage } from '@/shared/lib/api'
import { usePositions, useDeletePosition } from '../../api'
import type { PositionDTO, PositionSort, PositionStatus } from '../../types'
import { PositionFormDialog } from './position-form-dialog'
import { HiringFilterPopover } from '../hiring-filter-popover'
import { HiringSortPopover } from '../hiring-sort-popover'

const MENU_ITEM =
  'w-full text-left px-3 py-1.5 text-xs hover:bg-warm flex items-center gap-2.5 disabled:text-muted/50 disabled:hover:bg-transparent disabled:cursor-not-allowed'

const STATUS_OPTIONS = [
  { value: 'ACTIVE', label: 'Active' },
  { value: 'INACTIVE', label: 'Inactive' },
]

const SORT_OPTIONS: { value: PositionSort; label: string }[] = [
  { value: 'newest', label: 'Newest first' },
  { value: 'oldest', label: 'Oldest first' },
  { value: 'name_asc', label: 'Name A → Z' },
  { value: 'name_desc', label: 'Name Z → A' },
  { value: 'status_active', label: 'Status: Active first' },
  { value: 'status_inactive', label: 'Status: Inactive first' },
]

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

function StatusBadge({ status }: { status: PositionStatus }) {
  const active = status === 'ACTIVE'
  return (
    <span
      className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium ${
        active ? 'bg-tag-green text-tag-green-text' : 'bg-warm text-muted'
      }`}
    >
      {active ? 'Active' : 'Inactive'}
    </span>
  )
}

function ContextMenu({
  position,
  pos,
  onClose,
  onEdit,
  onDelete,
}: {
  position: PositionDTO
  pos: { x: number; y: number }
  onClose: () => void
  onEdit: () => void
  onDelete: () => void
}) {
  const ref = useRef<HTMLDivElement>(null)
  const adjusted = useClampToViewport(ref, pos)

  useClickOutside(ref, onClose)
  useEffect(() => {
    const onEsc = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onEsc)
    return () => document.removeEventListener('keydown', onEsc)
  }, [onClose])

  const canDelete = position.openingsCount === 0

  return (
    <div
      ref={ref}
      role="menu"
      className="fixed z-50 w-48 bg-white border border-border rounded-lg shadow-md py-1"
      style={{ left: adjusted?.left ?? pos.x, top: adjusted?.top ?? pos.y }}
    >
      <button
        data-manage="hiring"
        className={MENU_ITEM}
        onClick={() => {
          onEdit()
          onClose()
        }}
      >
        Edit position
      </button>
      <div className="border-t border-border my-1" />
      <button
        data-manage="hiring"
        className={`${MENU_ITEM} text-red-600 hover:bg-red-50`}
        disabled={!canDelete}
        onClick={() => {
          onDelete()
          onClose()
        }}
      >
        Delete position
      </button>
      {!canDelete && (
        <div className="text-[10.5px] text-muted/70 px-3 pt-1 pb-1.5 leading-snug">
          Remove its job openings before deleting.
        </div>
      )}
    </div>
  )
}

export function PositionsPanel() {
  const [statusFilter, setStatusFilter] = useState<PositionStatus | undefined>(undefined)
  const [sort, setSort] = useState<PositionSort>('newest')

  const { data, isLoading } = usePositions({ status: statusFilter, sort })
  const del = useDeletePosition()
  const rows = data ?? []

  const [formOpen, setFormOpen] = useState(false)
  const [editPosition, setEditPosition] = useState<PositionDTO | null>(null)
  const [deletePosition, setDeletePosition] = useState<PositionDTO | null>(null)
  const [menu, setMenu] = useState<{ position: PositionDTO; pos: { x: number; y: number } } | null>(
    null,
  )

  async function confirmDelete() {
    if (!deletePosition) return
    try {
      await del.mutateAsync(deletePosition.id)
      toast.success('Position deleted')
      setDeletePosition(null)
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Delete failed'))
    }
  }

  return (
    <div className="flex flex-col gap-4 min-h-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          data-manage="hiring"
          type="button"
          onClick={() => setFormOpen(true)}
          className="inline-flex items-center bg-accent text-white hover:bg-accent/90 rounded-lg h-9 px-4 text-sm font-medium cursor-pointer shrink-0"
        >
          + Add Position
        </button>
        <div className="flex items-center gap-2 flex-wrap">
          <HiringFilterPopover
            label="Status"
            allLabel="All statuses"
            options={STATUS_OPTIONS}
            value={statusFilter}
            onChange={(v) => setStatusFilter(v as PositionStatus | undefined)}
          />
          <HiringSortPopover value={sort} options={SORT_OPTIONS} onChange={setSort} />
        </div>
      </div>

      <div className="bg-white border border-border rounded-xl overflow-hidden">
        <div className="overflow-auto max-h-[calc(100dvh-18rem)]">
          <table className="w-full min-w-240">
            <thead>
              <tr className="bg-surface border-b border-border text-left">
                <th className="sticky top-0 z-10 bg-surface px-5 py-2.5 text-[11px] uppercase tracking-wider font-medium text-muted whitespace-nowrap">
                  Title
                </th>
                <th className="sticky top-0 z-10 bg-surface px-5 py-2.5 text-[11px] uppercase tracking-wider font-medium text-muted whitespace-nowrap">
                  Department
                </th>
                <th className="sticky top-0 z-10 bg-surface px-5 py-2.5 text-[11px] uppercase tracking-wider font-medium text-muted whitespace-nowrap">
                  Location
                </th>
                <th className="sticky top-0 z-10 bg-surface px-5 py-2.5 text-[11px] uppercase tracking-wider font-medium text-muted whitespace-nowrap">
                  Status
                </th>
                <th className="sticky top-0 z-10 bg-surface px-5 py-2.5 text-[11px] uppercase tracking-wider font-medium text-muted whitespace-nowrap">
                  Openings
                </th>
                <th className="sticky top-0 z-10 bg-surface px-5 py-2.5 text-[11px] uppercase tracking-wider font-medium text-muted whitespace-nowrap">
                  Created At
                </th>
                <th className="sticky top-0 z-10 bg-surface px-5 py-2.5 text-[11px] uppercase tracking-wider font-medium text-muted text-right whitespace-nowrap">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="py-12 px-5 text-center text-muted text-sm">
                    Loading…
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-16 px-5 text-center">
                    <p className="text-sm text-ink font-medium">No positions found</p>
                    <p className="text-xs text-muted mt-1">
                      Add a position so you can post job openings against it.
                    </p>
                  </td>
                </tr>
              ) : (
                rows.map((p) => {
                  const canDelete = p.openingsCount === 0
                  return (
                    <tr
                      key={p.id}
                      onContextMenu={(e) => {
                        e.preventDefault()
                        setMenu({ position: p, pos: { x: e.clientX, y: e.clientY } })
                      }}
                      className="border-b border-border last:border-b-0 hover:bg-warm/40 transition-colors"
                    >
                      <td className="px-5 py-3">
                        <div className="min-w-0 max-w-72">
                          <div className="text-sm font-semibold text-ink line-clamp-2 wrap-break-word">
                            {p.title}
                          </div>
                          {p.description && (
                            <div className="text-xs text-muted mt-0.5 truncate">
                              {p.description}
                            </div>
                          )}
                        </div>
                      </td>
                      <td className="px-5 py-3 whitespace-nowrap">
                        <span className="text-sm text-muted">{p.department || '—'}</span>
                      </td>
                      <td className="px-5 py-3 whitespace-nowrap">
                        <span className="text-sm text-muted">{p.location || '—'}</span>
                      </td>
                      <td className="px-5 py-3 whitespace-nowrap">
                        <StatusBadge status={p.status} />
                      </td>
                      <td className="px-5 py-3 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center justify-center min-w-6 rounded-full px-2 py-0.5 text-xs font-medium tabular-nums ${
                            p.openingsCount > 0
                              ? 'bg-tag-blue text-tag-blue-text'
                              : 'bg-warm text-muted'
                          }`}
                        >
                          {p.openingsCount}
                        </span>
                      </td>
                      <td className="px-5 py-3">
                        <span className="text-xs text-muted whitespace-nowrap">
                          {formatDate(p.createdAt)}
                        </span>
                      </td>
                      <td className="px-5 py-3 whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            data-manage="hiring"
                            type="button"
                            title="Edit position"
                            aria-label="Edit position"
                            onClick={() => setEditPosition(p)}
                            className="text-muted hover:text-ink hover:bg-warm rounded p-1.5 transition-colors cursor-pointer"
                          >
                            <Pencil size={14} />
                          </button>
                          <button
                            data-manage="hiring"
                            type="button"
                            onClick={() => setDeletePosition(p)}
                            disabled={!canDelete}
                            title={canDelete ? 'Delete position' : 'Remove its job openings first'}
                            aria-label="Delete position"
                            className="text-muted hover:text-red-600 hover:bg-red-50 rounded p-1.5 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-transparent disabled:hover:text-muted"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {menu && (
        <ContextMenu
          position={menu.position}
          pos={menu.pos}
          onClose={() => setMenu(null)}
          onEdit={() => setEditPosition(menu.position)}
          onDelete={() => setDeletePosition(menu.position)}
        />
      )}

      <PositionFormDialog open={formOpen} onClose={() => setFormOpen(false)} />
      <PositionFormDialog
        open={!!editPosition}
        onClose={() => setEditPosition(null)}
        position={editPosition}
      />

      <ConfirmModal
        open={!!deletePosition}
        onClose={() => setDeletePosition(null)}
        onConfirm={confirmDelete}
        pending={del.isPending}
        title="Delete position?"
        message="This permanently removes the position. Job openings must be removed first."
        confirmLabel="Delete"
        danger
      />
    </div>
  )
}
