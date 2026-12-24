import { useState } from 'react'

interface CalendarAddMenuProps {
  canAddMeeting: boolean
  canAddReminder: boolean
  onAddMeeting: () => void
  onAddReminder: () => void
}

export function CalendarAddMenu({
  canAddMeeting,
  canAddReminder,
  onAddMeeting,
  onAddReminder,
}: CalendarAddMenuProps) {
  const [open, setOpen] = useState(false)
  if (!canAddMeeting && !canAddReminder) return null

  return (
    <div className="relative">
      <button
        data-manage="calendar"
        onClick={() => setOpen(!open)}
        className="flex items-center gap-2 px-4 py-2.5 bg-accent text-surface rounded-xl text-sm font-medium hover:bg-accent/90 transition-colors"
      >
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <line x1="12" y1="5" x2="12" y2="19" />
          <line x1="5" y1="12" x2="19" y2="12" />
        </svg>
        Add
        <svg
          width="12"
          height="12"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <polyline points="6 9 12 15 18 9" />
        </svg>
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-20" onClick={() => setOpen(false)} />
          <div className="absolute right-0 top-full mt-1 bg-white border border-border rounded-lg shadow-lg py-1 min-w-[160px] z-30">
            {canAddMeeting && (
              <button
                className="w-full text-left px-3 py-1.5 text-sm text-ink hover:bg-warm transition-colors"
                onClick={() => {
                  onAddMeeting()
                  setOpen(false)
                }}
              >
                Meeting
              </button>
            )}
            {canAddReminder && (
              <button
                className="w-full text-left px-3 py-1.5 text-sm text-ink hover:bg-warm transition-colors"
                onClick={() => {
                  onAddReminder()
                  setOpen(false)
                }}
              >
                Reminder
              </button>
            )}
          </div>
        </>
      )}
    </div>
  )
}
