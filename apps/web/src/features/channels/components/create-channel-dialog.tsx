import { Modal } from '@/shared/components/modal'
import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router'
import { toast } from 'sonner'
import { createChannel } from '../api'
import { useChannelUsers } from '../hooks/use-channel-users'
import { UserAvatar } from '@/shared/components/user-avatar'

interface Props {
  open: boolean
  onClose: () => void
}

export function CreateChannelDialog({ open, onClose }: Props) {
  const [name, setName] = useState('')
  const [memberIds, setMemberIds] = useState<Set<string>>(new Set())
  const queryClient = useQueryClient()
  const navigate = useNavigate()

  const { data: users = [] } = useChannelUsers(open)

  const mutation = useMutation({
    mutationFn: async () => createChannel({ name: name.trim(), memberIds: Array.from(memberIds) }),
    onSuccess: (channel) => {
      queryClient.invalidateQueries({ queryKey: ['conversations'] })
      toast.success('Channel created')
      onClose()
      setName('')
      setMemberIds(new Set())
      navigate(`/conversations/${channel.id}`)
    },
    onError: (err: unknown) => {
      const message =
        (err as { response?: { data?: { error?: { message?: string } } } })?.response?.data?.error
          ?.message ?? 'Failed to create channel'
      toast.error(message)
    },
  })

  if (!open) return null

  function toggleMember(id: string) {
    setMemberIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const canSubmit = name.trim().length > 0 && !mutation.isPending

  return (
    <Modal
      open
      onClose={onClose}
      unstyled
      ariaLabel="New channel"
      className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4"
    >
      <div
        className="bg-white rounded-xl shadow-xl w-full max-w-md max-h-[80vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-border">
          <h2 className="text-lg font-medium text-ink">New Channel</h2>
        </div>

        <div className="px-5 py-4 space-y-4 flex-1 overflow-y-auto">
          <div>
            <label className="block text-xs font-medium text-muted mb-1">Name</label>
            <input
              type="text"
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. general"
              maxLength={80}
              className="w-full px-3 py-1.5 text-sm border border-border rounded-lg bg-white focus:outline-none focus:border-ink/40"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-muted mb-2">
              Members ({memberIds.size})
            </label>
            <div className="border border-border rounded-lg max-h-60 overflow-y-auto divide-y divide-border">
              {users.map((u) => {
                const fullName = `${u.firstName} ${u.lastName}`
                const checked = memberIds.has(u.id)
                return (
                  <label
                    key={u.id}
                    className="flex items-center gap-2.5 px-3 py-2 hover:bg-warm/50 cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleMember(u.id)}
                      className="rounded border-border"
                    />
                    <UserAvatar name={fullName} src={u.avatarUrl} userId={u.id} size="sm" />
                    <span className="text-sm text-ink flex-1">{fullName}</span>
                    <span className="text-[10px] text-muted">{u.role}</span>
                  </label>
                )
              })}
            </div>
          </div>
        </div>

        <div className="px-5 py-3 border-t border-border flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 text-sm text-muted hover:text-ink transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!canSubmit}
            onClick={() => mutation.mutate()}
            className="px-4 py-1.5 text-sm font-medium bg-ink text-surface rounded-lg disabled:opacity-50 hover:bg-accent transition-colors"
          >
            {mutation.isPending ? 'Creating…' : 'Create'}
          </button>
        </div>
      </div>
    </Modal>
  )
}
