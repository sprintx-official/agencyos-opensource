import { useNavigate } from 'react-router'
import { isBdEquivalent } from '@agencyos/types'
import { useAuthStore } from '@/shared/lib/auth'
import {
  canCreateMeeting,
  canCreateMeetingSchedule,
} from '@/features/meetings/components/meeting-permissions'
import { getMeetingDetailPath } from '@/features/meetings/components/meeting-video-navigation'
import type { CalendarItem } from '../types'
import { canJoinCalendarMeetingHuddle } from './calendar-meeting-actions'
import { usePolicy } from '@/shared/hooks/use-policy'

interface CalendarContextMenuProps {
  x: number
  y: number
  item: CalendarItem
  onClose: () => void
  onEdit: () => void
  onDelete: () => void
  onToggleComplete?: () => void
  onCopyLink?: () => void
  onJoinScheduledHuddle?: () => void
  isJoiningScheduledHuddle?: boolean
}

export function CalendarContextMenu({
  x,
  y,
  item,
  onClose,
  onEdit,
  onDelete,
  onToggleComplete,
  onCopyLink,
  onJoinScheduledHuddle,
  isJoiningScheduledHuddle = false,
}: CalendarContextMenuProps) {
  const navigate = useNavigate()
  const user = useAuthStore((s) => s.user)
  const role = user?.role
  const canWrite = role === 'OWNER' || isBdEquivalent(role)
  const { meetingEarlyJoinMinutes } = usePolicy()
  const canJoinHuddle = canJoinCalendarMeetingHuddle(item, new Date(), meetingEarlyJoinMinutes)

  const isOwnEventMenu = item.source === 'reminder' || item.source === 'time_block'
  if (isOwnEventMenu && !canWrite) return null

  const itemCls = 'w-full text-left px-3 py-1.5 text-xs text-ink hover:bg-warm transition-colors'

  function handleNav(path: string) {
    navigate(path)
    onClose()
  }

  return (
    <div
      className="fixed inset-0 z-40"
      onClick={onClose}
      onContextMenu={(e) => {
        e.preventDefault()
        onClose()
      }}
    >
      <div
        className="fixed z-50 bg-white border border-border rounded-lg shadow-lg py-1 min-w-[180px]"
        style={{ left: x, top: y }}
        onClick={(e) => e.stopPropagation()}
      >
        {item.source === 'meeting' && (
          <>
            <button
              className={itemCls}
              onClick={() => handleNav(getMeetingDetailPath(item.sourceId))}
            >
              View meeting detail
            </button>
            {canJoinHuddle && onJoinScheduledHuddle && (
              <button
                className={itemCls}
                disabled={isJoiningScheduledHuddle}
                onClick={() => {
                  onJoinScheduledHuddle()
                  onClose()
                }}
              >
                {isJoiningScheduledHuddle ? 'Joining...' : 'Join Huddle'}
              </button>
            )}
            {item.meetingLink && (
              <button
                className={itemCls}
                onClick={() => {
                  navigator.clipboard.writeText(item.meetingLink!)
                  onCopyLink?.()
                  onClose()
                }}
              >
                Copy meeting link
              </button>
            )}
            {(item.scheduleId ? canCreateMeetingSchedule({ role }) : canWrite) && (
              <button
                data-manage="calendar"
                className={itemCls}
                onClick={() => {
                  onEdit()
                  onClose()
                }}
              >
                {item.scheduleId ? 'Manage series' : 'Reschedule'}
              </button>
            )}
          </>
        )}

        {item.source === 'interview' && (
          <>
            <button
              className={itemCls}
              onClick={() => handleNav(`/hiring/candidates/${item.sourceId}`)}
            >
              View candidate
            </button>
            {item.meetingLink && (
              <>
                <button
                  className={itemCls}
                  onClick={() => {
                    const link = item.meetingLink!
                    const url = /^https?:\/\//i.test(link) ? link : `https://${link}`
                    window.open(url, '_blank', 'noopener,noreferrer')
                    onClose()
                  }}
                >
                  Join meeting
                </button>
                <button
                  className={itemCls}
                  onClick={() => {
                    navigator.clipboard.writeText(item.meetingLink!)
                    onCopyLink?.()
                    onClose()
                  }}
                >
                  Copy meeting link
                </button>
              </>
            )}
          </>
        )}

        {(item.source === 'deliverable_real_deadline' ||
          item.source === 'deliverable_internal_deadline') && (
          <>
            <button className={itemCls} onClick={() => handleNav(`/deliverables/${item.sourceId}`)}>
              View deliverable
            </button>
            {item.projectName && (
              <button className={itemCls} onClick={() => handleNav('/projects')}>
                View project
              </button>
            )}
          </>
        )}

        {item.source === 'task' && (
          <>
            <button className={itemCls} onClick={() => handleNav(`/tasks?id=${item.sourceId}`)}>
              View task
            </button>
            {onToggleComplete && (
              <button
                data-manage="calendar"
                className={itemCls}
                onClick={() => {
                  onToggleComplete()
                  onClose()
                }}
              >
                {item.isCompleted ? 'Mark incomplete' : 'Mark complete'}
              </button>
            )}
            {item.projectName && (
              <button className={itemCls} onClick={() => handleNav('/projects')}>
                View project
              </button>
            )}
          </>
        )}

        {(item.source === 'reminder' || item.source === 'time_block') && canWrite && (
          <>
            <button
              data-manage="calendar"
              className={itemCls}
              onClick={() => {
                onEdit()
                onClose()
              }}
            >
              Edit
            </button>
            <div className="my-1 border-t border-border" />
            <button
              data-manage="calendar"
              className="w-full text-left px-3 py-1.5 text-xs text-red-600 hover:bg-red-50 transition-colors"
              onClick={() => {
                onDelete()
                onClose()
              }}
            >
              Delete
            </button>
          </>
        )}
      </div>
    </div>
  )
}

interface EmptySlotMenuProps {
  x: number
  y: number
  onClose: () => void
  onNewMeeting: () => void
  onNewReminder: () => void
}

export function EmptySlotContextMenu({
  x,
  y,
  onClose,
  onNewMeeting,
  onNewReminder,
}: EmptySlotMenuProps) {
  const user = useAuthStore((s) => s.user)
  const canWrite = user?.role === 'OWNER' || isBdEquivalent(user?.role)
  const canMeet = canCreateMeeting({ role: user?.role })

  if (!canWrite && !canMeet) return null

  const itemCls = 'w-full text-left px-3 py-1.5 text-xs text-ink hover:bg-warm transition-colors'

  return (
    <div
      className="fixed inset-0 z-40"
      onClick={onClose}
      onContextMenu={(e) => {
        e.preventDefault()
        onClose()
      }}
    >
      <div
        className="fixed z-50 bg-white border border-border rounded-lg shadow-lg py-1 min-w-[160px]"
        style={{ left: x, top: y }}
        onClick={(e) => e.stopPropagation()}
      >
        <p className="px-3 py-1 text-[10px] font-medium text-muted uppercase tracking-wider">New</p>
        {canMeet && (
          <button
            className={itemCls}
            onClick={() => {
              onNewMeeting()
              onClose()
            }}
          >
            Meeting
          </button>
        )}
        {canWrite && (
          <button
            className={itemCls}
            onClick={() => {
              onNewReminder()
              onClose()
            }}
          >
            Reminder
          </button>
        )}
      </div>
    </div>
  )
}
