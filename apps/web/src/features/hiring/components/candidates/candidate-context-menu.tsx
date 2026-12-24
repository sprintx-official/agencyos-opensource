import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { useClampToViewport } from '@/shared/hooks/use-clamp-to-viewport'
import { useClickOutside } from '@/shared/hooks/use-click-outside'
import { CANDIDATE_KANBAN_COLUMNS } from '@/shared/lib/constants'
import { extractErrorMessage } from '@/shared/lib/api'
import { useDeleteCandidate, useUpdateCandidateStatus } from '../../api'
import type { CandidateDTO, CandidateStatus } from '../../types'
import { MenuIcon } from '../menu-icon'

interface CandidateContextMenuProps {
  candidate: CandidateDTO
  position: { x: number; y: number }
  onClose: () => void
  onOpen: (candidate: CandidateDTO) => void
  onEdit: (candidate: CandidateDTO) => void
  onAssign: (candidate: CandidateDTO) => void
  canManage: boolean
}

export function CandidateContextMenu({
  candidate,
  position,
  onClose,
  onOpen,
  onEdit,
  onAssign,
  canManage,
}: CandidateContextMenuProps) {
  const ref = useRef<HTMLDivElement>(null)
  const adjusted = useClampToViewport(ref, position)
  const [confirmDelete, setConfirmDelete] = useState(false)

  const updateStatus = useUpdateCandidateStatus()
  const deleteCandidate = useDeleteCandidate()

  useClickOutside(ref, onClose)
  useEffect(() => {
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onEsc)
    return () => document.removeEventListener('keydown', onEsc)
  }, [onClose])

  const handleStatusChange = async (status: CandidateStatus) => {
    if (status === candidate.status) {
      onClose()
      return
    }
    try {
      await updateStatus.mutateAsync({ id: candidate.id, status })
      toast.success('Status updated')
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to update status'))
    }
    onClose()
  }

  const handleDelete = async () => {
    try {
      await deleteCandidate.mutateAsync(candidate.id)
      toast.success('Candidate deleted')
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to delete candidate'))
    }
    onClose()
  }

  return (
    <div
      ref={ref}
      className="fixed z-50 w-52 bg-white border border-border rounded-lg shadow-md py-1"
      style={{ left: adjusted?.left ?? position.x, top: adjusted?.top ?? position.y }}
      role="menu"
    >
      <button
        onClick={() => {
          onOpen(candidate)
          onClose()
        }}
        className="w-full text-left px-3 py-1.5 text-xs hover:bg-warm flex items-center gap-2"
      >
        <MenuIcon>
          <rect x="3" y="3" width="18" height="18" rx="2" />
          <path d="M3 9h18M9 21V9" />
        </MenuIcon>
        Open
      </button>

      {canManage && (
        <>
          <button
            data-manage="hiring"
            onClick={() => {
              onEdit(candidate)
              onClose()
            }}
            className="w-full text-left px-3 py-1.5 text-xs hover:bg-warm flex items-center gap-2"
          >
            <MenuIcon>
              <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
              <path d="M18.5 2.5a2.12 2.12 0 0 1 3 3L12 15l-4 1 1-4Z" />
            </MenuIcon>
            Edit
          </button>

          <button
            data-manage="hiring"
            onClick={() => {
              onAssign(candidate)
              onClose()
            }}
            className="w-full text-left px-3 py-1.5 text-xs hover:bg-warm flex items-center gap-2"
          >
            <MenuIcon>
              <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
              <circle cx="9" cy="7" r="4" />
              <path d="M22 11h-6M19 8v6" />
            </MenuIcon>
            Assign Interviewers
          </button>

          <div className="border-t border-border my-1" />
          <div className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-muted">
            Move to
          </div>
          {CANDIDATE_KANBAN_COLUMNS.map(({ id, label }) => (
            <button
              key={id}
              onClick={() => handleStatusChange(id)}
              className={`w-full text-left px-3 py-1.5 text-xs hover:bg-warm flex items-center gap-2 ${
                candidate.status === id ? 'font-medium text-accent' : ''
              }`}
            >
              {candidate.status === id ? (
                <MenuIcon>
                  <polyline points="20 6 9 17 4 12" />
                </MenuIcon>
              ) : (
                <span className="w-3 shrink-0" />
              )}
              {label}
            </button>
          ))}

          <div className="border-t border-border my-1" />
          {!confirmDelete ? (
            <button
              data-manage="hiring"
              onClick={() => setConfirmDelete(true)}
              className="w-full text-left px-3 py-1.5 text-xs text-red-600 hover:bg-red-50 flex items-center gap-2"
            >
              <MenuIcon>
                <polyline points="3 6 5 6 21 6" />
                <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
              </MenuIcon>
              Delete
            </button>
          ) : (
            <div className="px-3 py-1.5 space-y-1.5">
              <p className="text-[10px] text-red-600 font-medium">Confirm delete?</p>
              <div className="flex gap-1.5">
                <button
                  data-manage="hiring"
                  onClick={handleDelete}
                  disabled={deleteCandidate.isPending}
                  className="flex-1 bg-red-500 text-white rounded px-2 py-1 text-[11px] font-medium hover:bg-red-600 disabled:opacity-50"
                >
                  Delete
                </button>
                <button
                  onClick={() => setConfirmDelete(false)}
                  className="flex-1 bg-gray-100 text-ink rounded px-2 py-1 text-[11px] font-medium hover:bg-gray-200"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  )
}
