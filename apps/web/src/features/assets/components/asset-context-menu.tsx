import { useEffect, useRef } from 'react'
import { useClampToViewport } from '@/shared/hooks/use-clamp-to-viewport'
import type { AssetDTO } from '../types'

interface Props {
  asset: AssetDTO
  position: { x: number; y: number }
  onClose: () => void
  onOpen: () => void
  onAssign: () => void
  onReturn: () => void
  onEdit: () => void
  onToggleRepair: () => void
  onRetire: () => void
  onDelete: () => void
}

const ITEM =
  'w-full text-left px-3 py-1.5 text-xs hover:bg-warm flex items-center gap-2.5 disabled:text-muted/50 disabled:hover:bg-transparent disabled:cursor-not-allowed'

const IC = 'w-3.5 h-3.5 shrink-0 text-muted'

function Icon({ path }: { path: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={IC}
    >
      <path d={path} />
    </svg>
  )
}

const ICONS = {
  open: 'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
  assign:
    'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M19 8v6M22 11h-6',
  return: 'M9 14 4 9l5-5M4 9h11a5 5 0 0 1 5 5v6',
  edit: 'M12 20h9M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4z',
  repair: 'M14.7 6.3a4 4 0 0 0-5.4 5.4l-6 6 3 3 6-6a4 4 0 0 0 5.4-5.4l-2.5 2.5-2-2z',
  retire: 'M3 7h18M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M6 7l1 13h10l1-13',
  trash: 'M3 6h18M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2M6 6v13a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1V6',
}

export function AssetContextMenu({
  asset,
  position,
  onClose,
  onOpen,
  onAssign,
  onReturn,
  onEdit,
  onToggleRepair,
  onRetire,
  onDelete,
}: Props) {
  const ref = useRef<HTMLDivElement>(null)
  const adjusted = useClampToViewport(ref, position)

  useEffect(() => {
    const onMouseDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose()
    }
    const onEsc = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('mousedown', onMouseDown)
    document.addEventListener('keydown', onEsc)
    return () => {
      document.removeEventListener('mousedown', onMouseDown)
      document.removeEventListener('keydown', onEsc)
    }
  }, [onClose])

  // "Held" follows the current holder, not status: an IN_REPAIR asset can still be assigned, and delete is blocked while assigned.
  const isAssigned = !!asset.currentAssigneeId
  const isRepair = asset.serviceState === 'IN_REPAIR'
  const isRetired = asset.status === 'RETIRED'
  const canAssign = asset.status === 'AVAILABLE'
  const canDelete = !asset.currentAssigneeId

  const run = (fn: () => void) => {
    fn()
    onClose()
  }

  return (
    <div
      ref={ref}
      role="menu"
      className="fixed z-50 w-52 bg-white border border-border rounded-lg shadow-md py-1"
      style={{ left: adjusted?.left ?? position.x, top: adjusted?.top ?? position.y }}
    >
      <button className={ITEM} onClick={() => run(onOpen)}>
        <Icon path={ICONS.open} />
        Open
      </button>

      {isAssigned ? (
        <button data-manage="assets" className={ITEM} onClick={() => run(onReturn)}>
          <Icon path={ICONS.return} />
          Unassign / return…
        </button>
      ) : canAssign ? (
        <button data-manage="assets" className={ITEM} onClick={() => run(onAssign)}>
          <Icon path={ICONS.assign} />
          Assign to…
        </button>
      ) : null}

      {!isRetired && (
        <button data-manage="assets" className={ITEM} onClick={() => run(onEdit)}>
          <Icon path={ICONS.edit} />
          Edit
        </button>
      )}

      <div className="border-t border-border my-1" />

      {!isRetired && (
        <button data-manage="assets" className={ITEM} onClick={() => run(onToggleRepair)}>
          <Icon path={ICONS.repair} />
          {isRepair ? 'Clear repair' : 'Mark in repair'}
          {(isRepair || isAssigned) && (
            <span className="ml-auto text-[10px] text-muted/60">
              {isRepair ? 'recompute' : 'keeps assignee'}
            </span>
          )}
        </button>
      )}

      {!isRetired && (
        <button className={ITEM} onClick={() => run(onRetire)}>
          <Icon path={ICONS.retire} />
          Retire
          {isAssigned && <span className="ml-auto text-[10px] text-muted/60">auto-returns</span>}
        </button>
      )}

      <div className="border-t border-border my-1" />

      <button
        data-manage="assets"
        className={`${ITEM} text-red-600 hover:bg-red-50`}
        onClick={() => run(onDelete)}
        disabled={!canDelete}
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="w-3.5 h-3.5 shrink-0"
        >
          <path d={ICONS.trash} />
        </svg>
        Delete asset
      </button>

      {!canDelete && (
        <div className="text-[10.5px] text-muted/70 px-3 pt-1 pb-1.5 leading-snug">
          Unassign before deleting — assigned assets can’t be deleted.
        </div>
      )}
    </div>
  )
}
