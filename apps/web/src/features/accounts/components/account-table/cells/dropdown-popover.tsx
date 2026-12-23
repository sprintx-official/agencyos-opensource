import { Popover } from '@/shared/components/popover'

interface DropdownPopoverProps {
  triggerRef: React.RefObject<HTMLElement | null>
  open: boolean
  onClose: () => void
  children: React.ReactNode
  minWidth?: number
}

export function DropdownPopover({
  triggerRef,
  open,
  onClose,
  children,
  minWidth,
}: DropdownPopoverProps) {
  return (
    <Popover
      anchorRef={triggerRef}
      open={open}
      onClose={onClose}
      side="bottom"
      align="start"
      offset={4}
    >
      <div
        className="bg-white border border-border rounded-lg shadow-lg py-1 max-h-60 overflow-y-auto"
        style={{ minWidth }}
      >
        {children}
      </div>
    </Popover>
  )
}
