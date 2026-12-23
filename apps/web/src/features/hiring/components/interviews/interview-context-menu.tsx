import { useEffect, useRef } from 'react'
import { useClampToViewport } from '@/shared/hooks/use-clamp-to-viewport'
import { useClickOutside } from '@/shared/hooks/use-click-outside'
import type { InterviewDTO } from '../../types'
import { MenuIcon } from '../menu-icon'

interface Props {
  interview: InterviewDTO
  position: { x: number; y: number }
  canManage: boolean
  onClose: () => void
  onEdit: (i: InterviewDTO) => void
  onReschedule: (i: InterviewDTO) => void
  onCancel: (i: InterviewDTO) => void
  onFeedback: (i: InterviewDTO) => void
  onGenerate?: (i: InterviewDTO) => void
  onReport?: (i: InterviewDTO) => void
  onRecordResponses?: (i: InterviewDTO) => void
}

export function InterviewContextMenu({
  interview,
  position,
  canManage,
  onClose,
  onEdit,
  onReschedule,
  onCancel,
  onFeedback,
  onGenerate,
  onReport,
  onRecordResponses,
}: Props) {
  const ref = useRef<HTMLDivElement>(null)
  const adjusted = useClampToViewport(ref, position)
  const active = interview.status === 'SCHEDULED' || interview.status === 'RESCHEDULED'
  const canReport = active || interview.status === 'COMPLETED'

  useClickOutside(ref, onClose)
  useEffect(() => {
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onEsc)
    return () => document.removeEventListener('keydown', onEsc)
  }, [onClose])

  const item = (label: string, icon: React.ReactNode, onClick: () => void, danger = false) => (
    <button
      onClick={() => {
        onClick()
        onClose()
      }}
      className={`w-full text-left px-3 py-1.5 text-xs flex items-center gap-2 ${
        danger ? 'text-red-600 hover:bg-red-50' : 'hover:bg-warm'
      }`}
    >
      <MenuIcon>{icon}</MenuIcon>
      {label}
    </button>
  )

  return (
    <div
      ref={ref}
      className="fixed z-50 w-52 bg-white border border-border rounded-lg shadow-md py-1"
      style={{ left: adjusted?.left ?? position.x, top: adjusted?.top ?? position.y }}
      role="menu"
    >
      {onGenerate &&
        active &&
        item(
          'Generate Questions',
          <>
            <path d="M5 3v4M3 5h4M6 17v4M4 19h4" />
            <path d="M13 3 11.5 8.5 6 10l5.5 1.5L13 17l1.5-5.5L20 10l-5.5-1.5L13 3Z" />
          </>,
          () => onGenerate(interview),
        )}
      {onRecordResponses &&
        active &&
        item(
          'Record Responses',
          <>
            <rect x="8" y="2" width="8" height="4" rx="1" />
            <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
            <path d="m9 14 2 2 4-4" />
          </>,
          () => onRecordResponses(interview),
        )}
      {onReport &&
        canReport &&
        item(
          'View Report',
          <>
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z" />
            <path d="M14 2v6h6M8 13h8M8 17h8" />
          </>,
          () => onReport(interview),
        )}
      {canManage ? (
        <>
          {item(
            'Edit',
            <>
              <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
              <path d="M18.5 2.5a2.12 2.12 0 0 1 3 3L12 15l-4 1 1-4Z" />
            </>,
            () => onEdit(interview),
          )}
          {active &&
            item(
              'Reschedule',
              <>
                <circle cx="12" cy="12" r="9" />
                <path d="M12 7v5l3 2" />
              </>,
              () => onReschedule(interview),
            )}
          {active &&
            item(
              'Cancel',
              <>
                <circle cx="12" cy="12" r="9" />
                <path d="M15 9l-6 6M9 9l6 6" />
              </>,
              () => onCancel(interview),
              true,
            )}
        </>
      ) : (
        <>
          {item(
            'Submit Feedback',
            <>
              <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2Z" />
            </>,
            () => onFeedback(interview),
          )}
          {active &&
            item(
              'Cancel',
              <>
                <circle cx="12" cy="12" r="9" />
                <path d="M15 9l-6 6M9 9l6 6" />
              </>,
              () => onCancel(interview),
              true,
            )}
        </>
      )}
    </div>
  )
}
