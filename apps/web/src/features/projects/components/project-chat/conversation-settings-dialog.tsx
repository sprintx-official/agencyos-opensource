import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import type { ChatUser } from '@/shared/lib/chat-store'
import { Modal } from '@/shared/components/modal'
import { Spinner } from '@/shared/components/spinner'
import { UserAvatar } from '@/shared/components/user-avatar'
import {
  fetchConversationSettings,
  saveConversationSettings,
  type ConversationSettings,
} from './conversation-settings-api'
import { ConversationPhotoRow } from './conversation-photo-row'

interface ConversationSettingsDialogProps {
  open: boolean
  conversationId: string
  members: Array<{ user: ChatUser; isOnline: boolean }>
  onManageMembers: () => void
  onClose: () => void
}

export function ConversationSettingsDialog({
  open,
  conversationId,
  members,
  onManageMembers,
  onClose,
}: ConversationSettingsDialogProps) {
  const queryClient = useQueryClient()
  const queryKey = ['conversation-settings', conversationId] as const
  const { data: settings, isLoading } = useQuery({
    queryKey,
    enabled: open,
    queryFn: () => fetchConversationSettings(conversationId),
  })
  const mutation = useMutation({
    mutationFn: (recordHuddlesByDefault: boolean) =>
      saveConversationSettings(conversationId, recordHuddlesByDefault),
    onSuccess: (data) => queryClient.setQueryData<ConversationSettings>(queryKey, data),
    onError: () => toast.error('Failed to update channel settings'),
  })

  return (
    <Modal open={open} onClose={onClose}>
      <div className="mx-4 flex max-h-[85vh] w-full max-w-lg flex-col rounded-2xl border border-border bg-white shadow-2xl sm:mx-0">
        <div className="flex items-center justify-between border-b border-border px-6 py-5">
          <div>
            <h2 className="text-lg font-semibold text-ink">Channel settings</h2>
            <p className="mt-0.5 text-xs text-muted">Photo, people and huddle preferences</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close channel settings"
            className="rounded-lg p-2 text-muted transition-colors hover:bg-warm hover:text-ink"
          >
            <span aria-hidden="true">×</span>
          </button>
        </div>

        {isLoading || !settings ? (
          <div className="flex min-h-40 items-center justify-center">
            <Spinner />
          </div>
        ) : (
          <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5">
            {settings.photo && <ConversationPhotoRow photo={settings.photo} />}
            <section>
              <div className="mb-3 flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-semibold text-ink">Members</h3>
                  <p className="text-xs text-muted">{members.length} people have access</p>
                </div>
                {settings.canManage && (
                  <button
                    type="button"
                    onClick={onManageMembers}
                    className="rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-ink hover:bg-warm"
                  >
                    Manage members
                  </button>
                )}
              </div>
              <div className="max-h-48 divide-y divide-border overflow-y-auto rounded-xl border border-border">
                {members.map(({ user, isOnline }) => {
                  const name = `${user.firstName} ${user.lastName}`.trim() || 'Unknown'
                  return (
                    <div key={user.id} className="flex items-center gap-3 px-3 py-2.5">
                      <UserAvatar
                        name={name}
                        src={user.avatarUrl}
                        userId={user.id}
                        size="sm"
                        isOnline={isOnline}
                      />
                      <span className="min-w-0 flex-1 truncate text-sm text-ink">{name}</span>
                    </div>
                  )
                })}
              </div>
            </section>

            <section>
              <h3 className="text-sm font-semibold text-ink">Huddles</h3>
              <label className="mt-3 flex items-start justify-between gap-4 rounded-xl border border-border p-4">
                <span>
                  <span className="block text-sm font-medium text-ink">
                    Record every huddle automatically
                  </span>
                  <span className="mt-1 block text-xs leading-5 text-muted">
                    Recording starts after the first participant connects.
                  </span>
                  {!settings.canManage && (
                    <span className="mt-1 block text-xs text-muted">
                      Only member managers can change this setting
                    </span>
                  )}
                </span>
                <input
                  type="checkbox"
                  role="switch"
                  aria-label="Record every huddle automatically"
                  checked={settings.recordHuddlesByDefault}
                  disabled={!settings.canManage || mutation.isPending}
                  onChange={(event) => mutation.mutate(event.target.checked)}
                  className="mt-0.5 h-5 w-9 cursor-pointer accent-ink disabled:cursor-not-allowed disabled:opacity-50"
                />
              </label>
            </section>
          </div>
        )}

        <div className="flex justify-end border-t border-border px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-4 py-2 text-sm text-muted hover:bg-warm hover:text-ink"
          >
            Close
          </button>
        </div>
      </div>
    </Modal>
  )
}
