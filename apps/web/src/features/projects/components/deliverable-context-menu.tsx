import { useState, useEffect, useRef } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { useUpdateDeliverable } from '../api/deliverables'
import { useClampToViewport } from '@/shared/hooks/use-clamp-to-viewport'
import type { DeliverableInfo, DeliverableStatus, Project } from '@agencyos/types'

interface DeliverableContextMenuProps {
  deliverable: DeliverableInfo
  projectId: string
  position: { x: number; y: number }
  onClose: () => void
  onOpen: (d: DeliverableInfo) => void
  onDelete: (id: string) => void
  canDelete: boolean
}

const STATUSES: { id: DeliverableStatus; label: string }[] = [
  { id: 'PENDING', label: 'Pending' },
  { id: 'IN_PROGRESS', label: 'In Progress' },
  { id: 'IN_REVIEW', label: 'In Review' },
  { id: 'COMPLETED', label: 'Completed' },
  { id: 'ON_HOLD', label: 'On Hold' },
  { id: 'CANCELLED', label: 'Cancelled' },
]

function MenuIcon({ children }: { children: React.ReactNode }) {
  return (
    <svg
      width={12}
      height={12}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className="flex-shrink-0 text-muted"
    >
      {children}
    </svg>
  )
}

export function DeliverableContextMenu({
  deliverable,
  projectId,
  position,
  onClose,
  onOpen,
  onDelete,
  canDelete,
}: DeliverableContextMenuProps) {
  const ref = useRef<HTMLDivElement>(null)
  const queryClient = useQueryClient()
  const [confirmDelete, setConfirmDelete] = useState(false)
  const adjusted = useClampToViewport(ref, position)

  useEffect(() => {
    const onMouseDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose()
    }
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('mousedown', onMouseDown)
    document.addEventListener('keydown', onEsc)
    return () => {
      document.removeEventListener('mousedown', onMouseDown)
      document.removeEventListener('keydown', onEsc)
    }
  }, [onClose])

  const queryKey = ['projects', projectId] as const

  const statusMutation = useUpdateDeliverable(projectId, {
    onMutate: async ({ fields }) => {
      const status = fields.status as DeliverableStatus
      await queryClient.cancelQueries({ queryKey })
      const previous = queryClient.getQueryData<Project>(queryKey)
      queryClient.setQueryData<Project | undefined>(queryKey, (old) => {
        if (!old?.deliverables) return old
        return {
          ...old,
          deliverables: old.deliverables.map((d) =>
            d.id === deliverable.id ? { ...d, status } : d,
          ),
        }
      })
      return { previous }
    },
    onError: (_err, _status, context) => {
      if (context?.previous) queryClient.setQueryData(queryKey, context.previous)
      toast.error('Failed to update deliverable status')
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey })
      onClose()
    },
  })

  const handleCopyLink = () => {
    const url = `${window.location.origin}/projects/${projectId}/deliverables/${deliverable.id}`
    navigator.clipboard
      .writeText(url)
      .then(() => toast.success('Link copied'))
      .catch(() => toast.error('Failed to copy link'))
    onClose()
  }

  return (
    <div
      ref={ref}
      className="fixed z-50 w-48 bg-white border border-border rounded-lg shadow-md py-1"
      style={{ left: adjusted?.left ?? position.x, top: adjusted?.top ?? position.y }}
      role="menu"
    >
      <button
        onClick={() => {
          onOpen(deliverable)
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

      <button
        onClick={handleCopyLink}
        className="w-full text-left px-3 py-1.5 text-xs hover:bg-warm flex items-center gap-2"
      >
        <MenuIcon>
          <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
          <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
        </MenuIcon>
        Copy Link
      </button>

      <div className="border-t border-border my-1" />

      <div className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-muted">
        Status
      </div>
      {STATUSES.map(({ id, label }) => (
        <button
          key={id}
          onClick={() => statusMutation.mutate({ id: deliverable.id, fields: { status: id } })}
          className={`w-full text-left px-3 py-1.5 text-xs hover:bg-warm flex items-center gap-2 ${
            deliverable.status === id ? 'font-medium text-accent' : ''
          }`}
        >
          {deliverable.status === id && (
            <MenuIcon>
              <polyline points="20 6 9 17 4 12" />
            </MenuIcon>
          )}
          {deliverable.status !== id && <span className="w-3 flex-shrink-0" />}
          {label}
        </button>
      ))}

      {canDelete && (
        <>
          <div className="border-t border-border my-1" />
          {!confirmDelete ? (
            <button
              data-manage="projects"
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
                  onClick={() => {
                    onDelete(deliverable.id)
                    onClose()
                  }}
                  className="flex-1 bg-red-500 text-white rounded px-2 py-1 text-[11px] font-medium hover:bg-red-600"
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
