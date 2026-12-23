import type { User } from '@agencyos/types'
import { useClientChatContacts, useTeamUsers, useUpdateClientChatContact } from '../hooks/use-team'
import { Modal } from '@/shared/components/modal'
import { UserAvatar } from '@/shared/components/user-avatar'

interface Props {
  user: User
  onClose: () => void
}

export function ManageClientChatContactsModal({ user, onClose }: Props) {
  const usersQuery = useTeamUsers()
  const contactsQuery = useClientChatContacts(user.id)
  const updateContact = useUpdateClientChatContact(user.id)
  const grantedIds = new Set(contactsQuery.data?.map((contact) => contact.teamUserId) ?? [])
  const eligibleUsers = (usersQuery.data ?? []).filter(
    (candidate) => candidate.role !== 'CLIENT' && candidate.status === 'ACTIVE',
  )

  return (
    <Modal open onClose={onClose}>
      <div className="w-full max-w-md p-6 space-y-4">
        <div>
          <h2 className="text-lg text-ink">Allowed chat contacts</h2>
          <p className="text-sm text-muted mt-1">
            {user.firstName} can start direct chats only with selected team members.
          </p>
        </div>
        <div className="border border-border rounded-md max-h-72 overflow-auto">
          {usersQuery.isLoading || contactsQuery.isLoading ? (
            <div className="p-4 text-sm text-muted">Loading…</div>
          ) : eligibleUsers.length === 0 ? (
            <div className="p-4 text-sm text-muted">No active team members.</div>
          ) : (
            eligibleUsers.map((candidate) => {
              const enabled = grantedIds.has(candidate.id)
              return (
                <label
                  key={candidate.id}
                  className="flex items-center gap-3 px-3 py-2.5 hover:bg-warm cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={enabled}
                    disabled={updateContact.isPending}
                    onChange={(event) =>
                      updateContact.mutate({
                        teamUserId: candidate.id,
                        enabled: event.target.checked,
                      })
                    }
                  />
                  <UserAvatar
                    name={`${candidate.firstName} ${candidate.lastName}`}
                    src={candidate.avatarUrl}
                    userId={candidate.id}
                    size="sm"
                  />
                  <span className="text-sm text-ink">
                    {candidate.firstName} {candidate.lastName}
                  </span>
                </label>
              )
            })
          )}
        </div>
        <div className="flex justify-end">
          <button className="px-4 py-2 text-sm border border-border rounded-md" onClick={onClose}>
            Done
          </button>
        </div>
      </div>
    </Modal>
  )
}
