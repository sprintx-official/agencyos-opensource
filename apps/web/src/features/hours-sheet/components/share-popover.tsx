import { useState, useRef, useEffect } from 'react'
import { toast } from 'sonner'
import { SelectMenu } from '@/shared/components/select-menu'
import { useHoursShares, useCreateShares, useDeleteShare, useViewableUsers } from '../api'

interface SharePopoverProps {
  onClose: () => void
}

export function SharePopover({ onClose }: SharePopoverProps) {
  const ref = useRef<HTMLDivElement>(null)
  const [grantedToId, setGrantedToId] = useState('')
  const [selectedSubjects, setSelectedSubjects] = useState<string[]>([])

  const { data: allUsers = [], isError: usersError } = useViewableUsers()
  const { data: shares = [], isError: sharesError } = useHoursShares()
  const createShares = useCreateShares()
  const deleteShare = useDeleteShare()

  useEffect(() => {
    function handleMouseDown(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        onClose()
      }
    }
    document.addEventListener('mousedown', handleMouseDown)
    return () => document.removeEventListener('mousedown', handleMouseDown)
  }, [onClose])

  function toggleSubject(userId: string) {
    setSelectedSubjects((prev) =>
      prev.includes(userId) ? prev.filter((id) => id !== userId) : [...prev, userId],
    )
  }

  async function handleShare() {
    if (!grantedToId || selectedSubjects.length === 0) return
    try {
      await createShares.mutateAsync({ grantedToId, subjectUserIds: selectedSubjects })
      toast.success('Hours shared')
      setGrantedToId('')
      setSelectedSubjects([])
    } catch {
      toast.error('Failed to share hours')
    }
  }

  async function handleRevoke(shareId: string) {
    try {
      await deleteShare.mutateAsync(shareId)
      toast.success('Share revoked')
    } catch {
      toast.error('Failed to revoke share')
    }
  }

  const sharesByRecipient = shares.reduce<Record<string, typeof shares>>((acc, share) => {
    const key = share.grantedTo.id
    if (!acc[key]) acc[key] = []
    acc[key].push(share)
    return acc
  }, {})

  const userOptions = allUsers.map((user) => ({
    value: user.id,
    label: `${user.firstName} ${user.lastName}`,
  }))

  const isPending = createShares.isPending
  const canShare = grantedToId && selectedSubjects.length > 0 && !isPending

  return (
    <div
      ref={ref}
      className="absolute right-0 top-full mt-2 w-80 bg-white border border-border rounded-xl shadow-lg p-4 z-50"
    >
      <p className="text-sm font-medium mb-3">Share hours</p>

      {(usersError || sharesError) && (
        <p className="text-xs text-red-600 mb-2">Failed to load data. Try refreshing.</p>
      )}

      <div className="mb-3">
        <label className="text-xs text-muted block mb-1">Share with</label>
        <SelectMenu
          value={grantedToId}
          options={userOptions}
          onChange={setGrantedToId}
          ariaLabel="Share with"
          placeholder="Select person…"
          searchable
          className="w-full"
        />
      </div>

      <div className="mb-3">
        <label className="text-xs text-muted block mb-1">Select hours to share</label>
        <div className="space-y-1 max-h-36 overflow-y-auto">
          {allUsers.map((user) => (
            <label key={user.id} className="flex items-center gap-2 text-sm cursor-pointer">
              <input
                type="checkbox"
                checked={selectedSubjects.includes(user.id)}
                onChange={() => toggleSubject(user.id)}
                className="rounded"
              />
              {user.firstName} {user.lastName}
            </label>
          ))}
        </div>
      </div>

      <button
        onClick={handleShare}
        disabled={!canShare}
        className="w-full text-sm py-1.5 bg-ink text-white rounded-lg hover:bg-ink/90 disabled:opacity-50"
      >
        Share
      </button>

      {Object.keys(sharesByRecipient).length > 0 && (
        <div className="border-t border-border pt-3 mt-3 space-y-3">
          {Object.values(sharesByRecipient).map((group) => {
            const recipient = group[0].grantedTo
            return (
              <div key={recipient.id}>
                <p className="text-xs text-muted mb-1">
                  Shared with {recipient.firstName} {recipient.lastName}
                </p>
                <ul className="space-y-1">
                  {group.map((share) => (
                    <li key={share.id} className="flex items-center justify-between text-sm">
                      <span>
                        {share.subjectUser.firstName} {share.subjectUser.lastName}
                      </span>
                      <button
                        onClick={() => handleRevoke(share.id)}
                        disabled={deleteShare.isPending}
                        className="text-xs text-muted hover:text-red-600"
                      >
                        ×
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
