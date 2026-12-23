import { useMemo, useState } from 'react'
import { inputClass, labelClass } from '@/shared/lib/constants'
import { Modal } from '@/shared/components/modal'
import { SelectMenu } from '@/shared/components/select-menu'
import { UserAvatar } from '@/shared/components/user-avatar'
import type { TeamInfo } from '@agencyos/types'
import { useTeamMutations } from '../hooks/use-team-mutations'
import { useTeamUsers } from '../hooks/use-teams-query'

interface TeamFormProps {
  team?: TeamInfo
  onClose: () => void
}

export function TeamForm({ team, onClose }: TeamFormProps) {
  const { createTeam, updateTeam } = useTeamMutations()
  const [name, setName] = useState(team?.name ?? '')
  const [teamLeadId, setTeamLeadId] = useState(team?.teamLead.id ?? '')
  const [memberIds, setMemberIds] = useState<string[]>(team?.members.map((m) => m.id) ?? [])
  const [search, setSearch] = useState('')

  const { data: users = [] } = useTeamUsers()

  const assignable = useMemo(
    () =>
      users.filter(
        (u) =>
          u.status === 'ACTIVE' &&
          (u.role === 'BD' || u.role === 'BD_MANAGER' || u.role === 'BUILDER'),
      ),
    [users],
  )

  const memberCandidates = useMemo(() => {
    const q = search.trim().toLowerCase()
    return assignable
      .filter((u) => u.id !== teamLeadId)
      .filter((u) =>
        q === '' ? true : `${u.firstName} ${u.lastName} ${u.email ?? ''}`.toLowerCase().includes(q),
      )
  }, [assignable, teamLeadId, search])

  const toggleMember = (id: string) =>
    setMemberIds((prev) => (prev.includes(id) ? prev.filter((m) => m !== id) : [...prev, id]))

  const isPending = createTeam.isPending || updateTeam.isPending
  const canSubmit = name.trim() !== '' && teamLeadId !== '' && !isPending

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!canSubmit) return
    const values = {
      name: name.trim(),
      teamLeadId,
      memberIds: memberIds.filter((id) => id !== teamLeadId),
    }
    try {
      if (team) await updateTeam.mutateAsync({ id: team.id, values })
      else await createTeam.mutateAsync(values)
      onClose()
    } catch {
      // mutation onError already surfaces a toast
    }
  }

  return (
    <Modal open onClose={onClose}>
      <div className="relative bg-white rounded-xl border border-border shadow-xl w-full max-w-lg modal-panel">
        <div className="px-6 py-4 border-b border-border flex items-center justify-between">
          <h2 className="text-sm font-semibold text-ink uppercase tracking-wider">
            {team ? 'Edit Team' : 'New Team'}
          </h2>
          <button onClick={onClose} className="text-muted hover:text-ink transition-colors">
            <svg
              className="w-4 h-4"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              viewBox="0 0 24 24"
            >
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label className={labelClass}>Team Name</label>
            <input
              className={inputClass}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Design Pod"
              required
            />
          </div>

          <div>
            <label className={labelClass}>Team Lead</label>
            <SelectMenu
              value={teamLeadId}
              onChange={(next) => {
                setTeamLeadId(next)
                setMemberIds((prev) => prev.filter((id) => id !== next))
              }}
              options={assignable.map((u) => ({
                value: u.id,
                label: `${u.firstName} ${u.lastName}`,
              }))}
              placeholder="Select a team lead"
              ariaLabel="Team lead"
              searchable
              className="w-full"
            />
          </div>

          <div>
            <label className={labelClass}>Members ({memberIds.length})</label>
            <input
              className={`${inputClass} mb-2`}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search members…"
            />
            <div className="border border-border rounded-lg max-h-56 overflow-y-auto divide-y divide-border">
              {memberCandidates.length === 0 ? (
                <p className="px-3 py-3 text-xs text-muted">No matching members</p>
              ) : (
                memberCandidates.map((u) => {
                  const checked = memberIds.includes(u.id)
                  return (
                    <button
                      key={u.id}
                      type="button"
                      onClick={() => toggleMember(u.id)}
                      className="w-full flex items-center gap-2.5 px-3 py-2 text-left hover:bg-warm transition-colors"
                    >
                      <input type="checkbox" checked={checked} readOnly className="accent-accent" />
                      <UserAvatar
                        name={`${u.firstName} ${u.lastName}`}
                        src={u.avatarUrl}
                        size="sm"
                      />
                      <span className="text-sm text-ink">
                        {u.firstName} {u.lastName}
                      </span>
                      <span className="ml-auto text-xs text-muted">{u.role}</span>
                    </button>
                  )
                })
              )}
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="text-sm text-muted hover:text-ink transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!canSubmit}
              className="bg-accent text-surface rounded-lg px-5 py-2 text-sm font-medium hover:bg-accent/90 transition-colors disabled:opacity-40"
            >
              {isPending ? 'Saving…' : team ? 'Save Changes' : 'Create Team'}
            </button>
          </div>
        </form>
      </div>
    </Modal>
  )
}
