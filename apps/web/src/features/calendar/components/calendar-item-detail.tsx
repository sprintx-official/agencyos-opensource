import { useNavigate } from 'react-router'
import { toast } from 'sonner'
import type { CalendarItem } from '../types'
import { canJoinCalendarMeetingHuddle } from './calendar-meeting-actions'
import { CalendarItemDetailDialog } from './calendar-item-detail-dialog'
import { usePolicy } from '@/shared/hooks/use-policy'

interface CalendarItemDetailProps {
  item: CalendarItem | null
  canWrite: boolean
  isJoining: boolean
  onClose: () => void
  onEdit?: (item: CalendarItem) => void
  onDelete?: (item: CalendarItem) => void
  onToggleTask?: (item: CalendarItem) => void
  onJoinScheduledHuddle?: (item: CalendarItem) => void
}

export function CalendarItemDetail({
  item,
  canWrite,
  isJoining,
  onClose,
  onEdit,
  onDelete,
  onToggleTask,
  onJoinScheduledHuddle,
}: CalendarItemDetailProps) {
  const { meetingEarlyJoinMinutes } = usePolicy()
  const navigate = useNavigate()
  if (!item) return null

  function closeAfter(action: () => void) {
    action()
    onClose()
  }

  function openRecord() {
    if (item!.source === 'meeting') navigate(`/meetings?id=${item!.sourceId}`)
    else if (item!.source === 'interview') navigate(`/hiring/candidates/${item!.sourceId}`)
    else if (
      item!.source === 'deliverable_real_deadline' ||
      item!.source === 'deliverable_internal_deadline'
    )
      navigate(`/deliverables/${item!.sourceId}`)
    else if (item!.source === 'task') navigate(`/tasks?id=${item!.sourceId}`)
  }

  const editAction =
    canWrite &&
    onEdit &&
    (item.source === 'meeting' || item.source === 'reminder' || item.source === 'time_block')
      ? onEdit
      : undefined
  const deleteAction =
    canWrite && onDelete && (item.source === 'reminder' || item.source === 'time_block')
      ? onDelete
      : undefined
  const hasRecord = item.source !== 'reminder' && item.source !== 'time_block'
  const canJoinHuddle = canJoinCalendarMeetingHuddle(item, new Date(), meetingEarlyJoinMinutes)
  const canJoinInterview = item.source === 'interview' && Boolean(item.meetingLink)

  return (
    <CalendarItemDetailDialog
      item={item}
      onClose={onClose}
      onOpenRecord={hasRecord ? () => closeAfter(openRecord) : undefined}
      onOpenProject={item.projectName ? () => closeAfter(() => navigate('/projects')) : undefined}
      onEdit={editAction ? () => editAction(item) : undefined}
      onDelete={deleteAction ? () => closeAfter(() => deleteAction(item)) : undefined}
      onToggleComplete={
        item.source === 'task' && onToggleTask
          ? () => closeAfter(() => onToggleTask(item))
          : undefined
      }
      onJoin={
        canJoinHuddle && onJoinScheduledHuddle
          ? () => closeAfter(() => onJoinScheduledHuddle(item))
          : canJoinInterview
            ? () =>
                closeAfter(() => {
                  const link = item.meetingLink!
                  window.open(
                    /^https?:\/\//i.test(link) ? link : `https://${link}`,
                    '_blank',
                    'noopener,noreferrer',
                  )
                })
            : undefined
      }
      onCopyMeetingLink={
        item.meetingLink
          ? () => {
              navigator.clipboard.writeText(item.meetingLink!)
              toast.success('Link copied')
            }
          : undefined
      }
      isJoining={isJoining}
    />
  )
}
