import { useEffect, useLayoutEffect, useRef, useState } from 'react'

interface MenuPos {
  x: number
  y: number
}

const MENU_MARGIN = 8

interface Props {
  pos: MenuPos
  canSetCheckout: boolean
  canEdit: boolean
  canAddAttendance?: boolean
  isOnLeave?: boolean
  onSetCheckout: () => void
  onEditTimes: () => void
  onChangeLocation: () => void
  onAddAttendance?: () => void
  onMarkNoShow: () => void
  onMarkLeave?: () => void
  onUpdateLeave?: () => void
  onClearLeave?: () => void
  onClose: () => void
}

export function AttendanceRowMenu({
  pos,
  canSetCheckout,
  canEdit,
  canAddAttendance,
  isOnLeave,
  onSetCheckout,
  onEditTimes,
  onChangeLocation,
  onAddAttendance,
  onMarkNoShow,
  onMarkLeave,
  onUpdateLeave,
  onClearLeave,
  onClose,
}: Props) {
  const ref = useRef<HTMLDivElement>(null)
  const [clamped, setClamped] = useState<MenuPos>(pos)

  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const { offsetWidth, offsetHeight } = el
    const maxX = window.innerWidth - offsetWidth - MENU_MARGIN
    const maxY = window.innerHeight - offsetHeight - MENU_MARGIN
    setClamped({
      x: Math.max(MENU_MARGIN, Math.min(pos.x, maxX)),
      y: Math.max(MENU_MARGIN, Math.min(pos.y, maxY)),
    })
  }, [pos])

  useEffect(() => {
    function onClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose()
    }
    function onEsc(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('mousedown', onClick)
    document.addEventListener('keydown', onEsc)
    return () => {
      document.removeEventListener('mousedown', onClick)
      document.removeEventListener('keydown', onEsc)
    }
  }, [onClose])

  if (isOnLeave) {
    return (
      <div
        ref={ref}
        role="menu"
        style={{ top: clamped.y, left: clamped.x }}
        className="fixed z-50 w-56 rounded-lg border border-border bg-white p-1.5 text-sm shadow-xl"
      >
        {onUpdateLeave && (
          <button
            type="button"
            onClick={onUpdateLeave}
            className="block w-full rounded-md px-3 py-1.5 text-left hover:bg-warm cursor-pointer"
          >
            Update leave…
          </button>
        )}
        {onClearLeave && (
          <button
            type="button"
            onClick={onClearLeave}
            className="block w-full rounded-md px-3 py-1.5 text-left text-tag-red-text hover:bg-warm cursor-pointer"
          >
            Clear leave
          </button>
        )}
      </div>
    )
  }

  return (
    <div
      ref={ref}
      role="menu"
      style={{ top: clamped.y, left: clamped.x }}
      className="fixed z-50 w-56 rounded-lg border border-border bg-white p-1.5 text-sm shadow-xl"
    >
      {canAddAttendance && onAddAttendance && (
        <button
          data-manage="teamAttendance"
          type="button"
          onClick={onAddAttendance}
          className="block w-full rounded-md px-3 py-1.5 text-left hover:bg-warm cursor-pointer"
        >
          Add attendance…
        </button>
      )}
      <button
        data-manage="teamAttendance"
        type="button"
        disabled={!canSetCheckout}
        onClick={onSetCheckout}
        className="block w-full rounded-md px-3 py-1.5 text-left hover:bg-warm disabled:opacity-40 cursor-pointer"
      >
        Set checkout time
      </button>
      <button
        data-manage="teamAttendance"
        type="button"
        disabled={!canEdit}
        onClick={onEditTimes}
        className="block w-full rounded-md px-3 py-1.5 text-left hover:bg-warm disabled:opacity-40 cursor-pointer"
      >
        Edit times
      </button>
      <button
        type="button"
        disabled={!canEdit}
        onClick={onChangeLocation}
        className="block w-full rounded-md px-3 py-1.5 text-left hover:bg-warm disabled:opacity-40 cursor-pointer"
      >
        Change location
      </button>
      {onMarkLeave && (
        <button
          data-manage="teamAttendance"
          type="button"
          onClick={onMarkLeave}
          className="block w-full rounded-md px-3 py-1.5 text-left hover:bg-warm cursor-pointer"
        >
          Mark as leave
        </button>
      )}
      <button
        data-manage="teamAttendance"
        type="button"
        onClick={onMarkNoShow}
        className="block w-full rounded-md px-3 py-1.5 text-left text-tag-red-text hover:bg-warm cursor-pointer"
      >
        Mark no-show
      </button>
    </div>
  )
}
