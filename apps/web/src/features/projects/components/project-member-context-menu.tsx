import { useEffect, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { extractErrorMessage } from '@/shared/lib/api'
import { useClampToViewport } from '@/shared/hooks/use-clamp-to-viewport'
import { useRemoveProjectMember } from '../api/members'

interface ProjectMemberContextMenuProps {
  projectId: string
  memberId: string
  userName: string
  position: { x: number; y: number }
  onClose: () => void
}

export function ProjectMemberContextMenu({
  projectId,
  memberId,
  userName,
  position,
  onClose,
}: ProjectMemberContextMenuProps) {
  const ref = useRef<HTMLDivElement>(null)
  const queryClient = useQueryClient()
  const [confirmRemove, setConfirmRemove] = useState(false)
  const adjusted = useClampToViewport(ref, position)

  useEffect(() => {
    const closeOutside = (event: MouseEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) onClose()
    }
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('mousedown', closeOutside)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('mousedown', closeOutside)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [onClose])

  const removeMutation = useRemoveProjectMember(projectId, {
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['projects'] })
      void queryClient.invalidateQueries({ queryKey: ['chat-members'] })
      toast.success('Member removed from project')
      onClose()
    },
    onError: (error) => {
      toast.error(extractErrorMessage(error, 'Failed to remove member'))
    },
  })

  return (
    <div
      ref={ref}
      role="menu"
      onContextMenu={(event) => event.preventDefault()}
      className="fixed z-50 w-48 rounded-lg border border-border bg-white py-1 shadow-md"
      style={{ left: adjusted?.left ?? position.x, top: adjusted?.top ?? position.y }}
    >
      {!confirmRemove ? (
        <button
          data-manage="projects"
          type="button"
          role="menuitem"
          onClick={() => setConfirmRemove(true)}
          className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs text-red-600 hover:bg-red-50"
        >
          <svg
            width="12"
            height="12"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="shrink-0"
          >
            <polyline points="3 6 5 6 21 6" />
            <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
          </svg>
          Remove from project
        </button>
      ) : (
        <div className="space-y-1.5 px-3 py-1.5">
          <p className="text-[10px] font-medium text-red-600">Remove {userName}?</p>
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => removeMutation.mutate(memberId)}
              disabled={removeMutation.isPending}
              className="flex-1 rounded bg-red-500 px-2 py-1 text-[11px] font-medium text-white hover:bg-red-600 disabled:opacity-50"
            >
              {removeMutation.isPending ? 'Removing…' : 'Remove'}
            </button>
            <button
              type="button"
              onClick={() => setConfirmRemove(false)}
              disabled={removeMutation.isPending}
              className="flex-1 rounded bg-gray-100 px-2 py-1 text-[11px] font-medium text-ink hover:bg-gray-200 disabled:opacity-50"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
