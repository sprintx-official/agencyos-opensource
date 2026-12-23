import { useState } from 'react'
import { useAuthStore } from '@/shared/lib/auth'
import { MeetingFormDialog } from '@/features/meetings/components/meeting-form-dialog'
import {
  canCreateMeeting,
  canCreateManualMeeting,
} from '@/features/meetings/components/meeting-permissions'
import { ReminderFormDialog } from './event-form-dialog'

type CalendarCreateKind = 'meeting' | 'reminder'

export interface CalendarCreateSlot {
  startTime: string
  endTime?: string
  projectId?: string
  attendees?: { userId: string; name: string }[]
}

interface CalendarCreateDialogProps {
  slot: CalendarCreateSlot
  onClose: () => void
}

const KIND_LABELS: Record<CalendarCreateKind, string> = {
  meeting: 'Meeting',
  reminder: 'Reminder',
}

export function CalendarCreateDialog({ slot, onClose }: CalendarCreateDialogProps) {
  const role = useAuthStore((s) => s.user?.role)
  const canMeet = slot.projectId ? canCreateManualMeeting({ role }) : canCreateMeeting({ role })
  const kinds: CalendarCreateKind[] = [...(canMeet ? (['meeting'] as const) : []), 'reminder']
  const [kind, setKind] = useState<CalendarCreateKind>(kinds[0] ?? 'reminder')

  return (
    <>
      {kinds.length > 1 && (
        <div className="fixed left-1/2 top-4 z-[60] -translate-x-1/2">
          <div className="flex items-center gap-1 rounded-lg border border-border bg-white p-1 shadow-sm">
            {kinds.map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => setKind(option)}
                aria-pressed={kind === option}
                className={`rounded-md px-3 py-1 text-xs font-medium transition-colors ${
                  kind === option ? 'bg-ink text-white' : 'text-muted hover:bg-warm hover:text-ink'
                }`}
              >
                {KIND_LABELS[option]}
              </button>
            ))}
          </div>
        </div>
      )}

      {kind === 'meeting' && (
        <MeetingFormDialog
          open
          onClose={onClose}
          defaultStartTime={slot.startTime}
          defaultEndTime={slot.endTime}
          defaultProjectId={slot.projectId}
          defaultAttendees={slot.attendees}
        />
      )}

      {kind === 'reminder' && (
        <ReminderFormDialog open onClose={onClose} defaultStartTime={slot.startTime} />
      )}
    </>
  )
}
