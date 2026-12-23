import { useEffect, useId, useLayoutEffect, useRef, type ReactNode, type RefObject } from 'react'
import { popoverStyle } from './popover-style'

type Side = 'top' | 'bottom'
type Align = 'start' | 'end' | 'center'

interface PopoverProps {
  anchorRef?: RefObject<HTMLElement | null>
  anchorElement?: HTMLElement | null
  open: boolean
  onClose?: () => void
  side?: Side
  align?: Align
  offset?: number
  className?: string
  children: ReactNode
}

export function Popover({
  anchorRef,
  anchorElement,
  open,
  onClose,
  side = 'bottom',
  align = 'start',
  offset = 4,
  className = '',
  children,
}: PopoverProps) {
  const reactId = useId().replace(/:/g, '')
  const anchorName = `--popover-${reactId}`
  const popoverRef = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    const el = anchorElement ?? anchorRef?.current ?? null
    if (!el) return
    const prev = el.style.getPropertyValue('anchor-name')
    el.style.setProperty('anchor-name', anchorName)
    return () => {
      if (prev) el.style.setProperty('anchor-name', prev)
      else el.style.removeProperty('anchor-name')
    }
  }, [anchorElement, anchorRef, anchorName])

  useLayoutEffect(() => {
    const el = popoverRef.current
    if (!el) return
    const isOpen = el.matches(':popover-open')
    if (open && !isOpen) el.showPopover()
    else if (!open && isOpen) el.hidePopover()
  }, [open])

  useEffect(() => {
    const el = popoverRef.current
    if (!el || !onClose) return
    const handleToggle = (e: Event) => {
      const evt = e as ToggleEvent
      if (evt.newState === 'closed') onClose()
    }
    el.addEventListener('toggle', handleToggle)
    return () => el.removeEventListener('toggle', handleToggle)
  }, [onClose])

  return (
    <div
      ref={popoverRef}
      popover="auto"
      data-modal-popover-open={open || undefined}
      data-popover-side={side}
      data-popover-align={align}
      style={popoverStyle(anchorName, offset)}
      className={`popover-panel ${className}`}
    >
      {children}
    </div>
  )
}
