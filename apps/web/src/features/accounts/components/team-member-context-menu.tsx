import { useState, useEffect, useRef } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { useRemoveAssignment } from '@/features/accounts/api'
import { useClampToViewport } from '@/shared/hooks/use-clamp-to-viewport'

interface TeamMemberContextMenuProps {
  accountId: string
  userId: string
  userName: string
  position: { x: number; y: number }
  onClose: () => void
}

export function TeamMemberContextMenu({
  accountId,
  userId,
  userName,
  position,
  onClose,
}: TeamMemberContextMenuProps) {
  const ref = useRef<HTMLDivElement>(null)
  const queryClient = useQueryClient()
  const [confirmRemove, setConfirmRemove] = useState(false)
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

  const removeMutation = useRemoveAssignment(accountId, {
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['accounts', accountId] })
      toast.success('Team member removed')
      onClose()
    },
    onError: () => toast.error('Failed to remove member'),
  })

  return (
    <div
      ref={ref}
      className="fixed z-50 w-48 bg-white border border-border rounded-lg shadow-md py-1"
      style={{ left: adjusted?.left ?? position.x, top: adjusted?.top ?? position.y }}
      role="menu"
    >
      {!confirmRemove ? (
        <button
          data-manage="accounts"
          onClick={() => setConfirmRemove(true)}
          className="w-full text-left px-3 py-1.5 text-xs text-red-600 hover:bg-red-50 flex items-center gap-2"
        >
          <svg
            width={12}
            height={12}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
            className="flex-shrink-0"
          >
            <polyline points="3 6 5 6 21 6" />
            <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
          </svg>
          Remove from account
        </button>
      ) : (
        <div className="px-3 py-1.5 space-y-1.5">
          <p className="text-[10px] text-red-600 font-medium">Remove {userName}?</p>
          <div className="flex gap-1.5">
            <button
              onClick={() => removeMutation.mutate(userId)}
              disabled={removeMutation.isPending}
              className="flex-1 bg-red-500 text-white rounded px-2 py-1 text-[11px] font-medium hover:bg-red-600 disabled:opacity-50"
            >
              {removeMutation.isPending ? '...' : 'Remove'}
            </button>
            <button
              onClick={() => setConfirmRemove(false)}
              className="flex-1 bg-gray-100 text-ink rounded px-2 py-1 text-[11px] font-medium hover:bg-gray-200"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
