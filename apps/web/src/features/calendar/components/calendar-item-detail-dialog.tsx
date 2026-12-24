import { X } from 'lucide-react'
import { Modal } from '@/shared/components/modal'
import type { CalendarItem } from '../types'
import { SOURCE_DOT_COLORS, SOURCE_LABELS } from '../types'

interface CalendarItemDetailDialogProps {
  item: CalendarItem | null
  onClose: () => void
  onOpenRecord?: () => void
  onOpenProject?: () => void
  onEdit?: () => void
  onDelete?: () => void
  onToggleComplete?: () => void
  onJoin?: () => void
  onCopyMeetingLink?: () => void
  isJoining?: boolean
}

export function CalendarItemDetailDialog({
  item,
  onClose,
  onOpenRecord,
  onOpenProject,
  onEdit,
  onDelete,
  onToggleComplete,
  onJoin,
  onCopyMeetingLink,
  isJoining = false,
}: CalendarItemDetailDialogProps) {
  if (!item) return null

  const start = new Date(item.startTime)
  const dateLabel = start.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  })
  const timeLabel = item.isAllDay
    ? 'All day'
    : `${formatTime(item.startTime)}${item.endTime ? ` – ${formatTime(item.endTime)}` : ''}`
  const assignedTo = item.assignedTo
    ? `${item.assignedTo.firstName} ${item.assignedTo.lastName}`
    : null

  return (
    <Modal open onClose={onClose}>
      <div className="relative flex max-h-[90vh] w-full max-w-lg flex-col rounded-2xl border border-border bg-white shadow-2xl modal-panel sm:mx-0">
        <div className="flex items-start justify-between gap-4 border-b border-border px-5 py-5 sm:px-6">
          <div className="min-w-0">
            <div className="mb-2 flex items-center gap-2 text-xs font-medium text-muted">
              <span className={`h-2 w-2 rounded-full ${SOURCE_DOT_COLORS[item.source]}`} />
              <span>{SOURCE_LABELS[item.source]}</span>
              {item.scheduleId && (
                <>
                  <span aria-hidden>·</span>
                  <span>Recurring meeting</span>
                </>
              )}
            </div>
            <h2
              className="text-2xl leading-tight text-ink"
              style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}
            >
              {item.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="shrink-0 rounded-lg p-1.5 text-muted transition-colors hover:bg-warm hover:text-ink"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5 sm:px-6">
          <dl className="grid grid-cols-[6rem_minmax(0,1fr)] gap-x-4 gap-y-3 text-sm">
            <DetailRow label="Date" value={dateLabel} />
            <DetailRow label="Time" value={timeLabel} />
            <DetailRow label="Status" value={item.isCompleted ? 'Completed' : 'Open'} />
            <DetailRow label="Project" value={item.projectName} />
            <DetailRow label="Account" value={item.accountName} />
            <DetailRow label="Assigned to" value={assignedTo} />
          </dl>

          {item.description && (
            <section>
              <h3 className="mb-1.5 text-xs font-medium uppercase tracking-wide text-muted">
                Description
              </h3>
              <p className="whitespace-pre-wrap text-sm leading-6 text-ink">{item.description}</p>
            </section>
          )}

          {item.meetingLink && (
            <section>
              <h3 className="mb-1.5 text-xs font-medium uppercase tracking-wide text-muted">
                Meeting link
              </h3>
              <p className="break-all text-sm text-ink">{item.meetingLink}</p>
            </section>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border bg-surface/50 px-5 py-4 sm:px-6">
          {onDelete && (
            <button
              data-manage="calendar"
              type="button"
              onClick={onDelete}
              className="mr-auto rounded-lg px-3 py-2 text-sm text-red-600 transition-colors hover:bg-red-50"
            >
              Delete
            </button>
          )}
          {onCopyMeetingLink && (
            <ActionButton onClick={onCopyMeetingLink}>Copy meeting link</ActionButton>
          )}
          {onOpenProject && <ActionButton onClick={onOpenProject}>Open Project</ActionButton>}
          {onToggleComplete && (
            <ActionButton onClick={onToggleComplete}>
              {item.isCompleted ? 'Mark incomplete' : 'Mark complete'}
            </ActionButton>
          )}
          {onEdit && (
            <ActionButton onClick={onEdit}>
              {item.scheduleId
                ? 'Manage series'
                : item.source === 'meeting'
                  ? 'Reschedule'
                  : 'Edit'}
            </ActionButton>
          )}
          {onOpenRecord && (
            <ActionButton onClick={onOpenRecord}>{getOpenLabel(item.source)}</ActionButton>
          )}
          {onJoin && (
            <button
              type="button"
              onClick={onJoin}
              disabled={isJoining}
              className="rounded-lg bg-ink px-4 py-2 text-sm font-medium text-surface transition-colors hover:bg-accent disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isJoining
                ? 'Joining…'
                : item.source === 'interview'
                  ? 'Join meeting'
                  : 'Join Huddle'}
            </button>
          )}
        </div>
      </div>
    </Modal>
  )
}

function DetailRow({ label, value }: { label: string; value: string | null }) {
  if (!value) return null
  return (
    <>
      <dt className="text-muted">{label}</dt>
      <dd className="min-w-0 break-words text-ink">{value}</dd>
    </>
  )
}

function ActionButton({ children, onClick }: { children: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="rounded-lg border border-border bg-white px-3 py-2 text-sm text-ink transition-colors hover:bg-warm"
    >
      {children}
    </button>
  )
}

function formatTime(iso: string) {
  return new Date(iso).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
}

function getOpenLabel(source: CalendarItem['source']) {
  if (source === 'meeting') return 'Open Meeting'
  if (source === 'interview') return 'Open Candidate'
  if (source === 'task') return 'Open Task'
  return 'Open Deliverable'
}
