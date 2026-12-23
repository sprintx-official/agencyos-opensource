import type { ChatAttendanceStatus } from '@agencyos/types'

const STATUS_DISPLAY: Record<ChatAttendanceStatus, { label: string; className: string }> = {
  PRESENT: { label: 'Present', className: 'bg-tag-green text-tag-green-text' },
  ABSENT: { label: 'Absent', className: 'bg-tag-red text-tag-red-text' },
  ON_BREAK: { label: 'On break', className: 'bg-tag-amber text-tag-amber-text' },
  ON_LEAVE: { label: 'On leave', className: 'bg-tag-purple text-tag-purple-text' },
}

export function ChatAttendanceStatusBadge({
  status,
}: {
  status: ChatAttendanceStatus | null | undefined
}) {
  const display = status ? STATUS_DISPLAY[status] : undefined
  if (!display) return null
  return (
    <span
      className={`inline-flex items-center rounded-full px-1.5 py-0.5 text-[10px] font-medium leading-none ${display.className}`}
    >
      {display.label}
    </span>
  )
}
