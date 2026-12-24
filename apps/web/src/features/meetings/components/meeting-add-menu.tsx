import { Plus } from 'lucide-react'

export function MeetingAddMenu({
  canAddMeeting,
  onAddMeeting,
}: {
  canAddMeeting: boolean
  onAddMeeting: () => void
}) {
  if (!canAddMeeting) return null

  return (
    <button
      data-manage="meetings"
      type="button"
      onClick={onAddMeeting}
      className="flex items-center gap-2 rounded-lg bg-ink px-4 py-1.5 text-sm font-medium text-surface transition-colors hover:bg-accent"
    >
      <Plus className="size-3.5" />
      Add Meeting
    </button>
  )
}
