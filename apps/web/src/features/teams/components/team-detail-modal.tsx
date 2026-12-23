import { Modal } from '@/shared/components/modal'
import { UserAvatar } from '@/shared/components/user-avatar'
import type { TeamInfo } from '@agencyos/types'
import { TeamAvatar } from './team-avatar'

interface TeamDetailModalProps {
  team: TeamInfo
  onClose: () => void
}

export function TeamDetailModal({ team, onClose }: TeamDetailModalProps) {
  return (
    <Modal open onClose={onClose}>
      <div className="relative bg-white rounded-xl border border-border shadow-xl w-full max-w-md modal-panel">
        <div className="px-6 py-4 border-b border-border flex items-center gap-3">
          <TeamAvatar name={team.name} size="lg" />
          <h2 className="text-base font-semibold text-ink flex-1 truncate">{team.name}</h2>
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

        <div className="p-6 space-y-5">
          <div>
            <p className="text-[11px] uppercase tracking-wider text-muted font-medium mb-2">Lead</p>
            <div className="flex items-center gap-2.5">
              <UserAvatar
                name={`${team.teamLead.firstName} ${team.teamLead.lastName}`}
                src={team.teamLead.avatarUrl}
                size="sm"
              />
              <span className="text-sm text-ink">
                {team.teamLead.firstName} {team.teamLead.lastName}
              </span>
              <span className="ml-auto text-xs text-muted">{team.teamLead.role}</span>
            </div>
          </div>

          <div>
            <p className="text-[11px] uppercase tracking-wider text-muted font-medium mb-2">
              Members ({team.members.length})
            </p>
            {team.members.length === 0 ? (
              <p className="text-sm text-muted">No members yet.</p>
            ) : (
              <ul className="space-y-2 max-h-64 overflow-y-auto">
                {team.members.map((m) => (
                  <li key={m.id} className="flex items-center gap-2.5">
                    <UserAvatar name={`${m.firstName} ${m.lastName}`} src={m.avatarUrl} size="sm" />
                    <span className="text-sm text-ink">
                      {m.firstName} {m.lastName}
                    </span>
                    <span className="ml-auto text-xs text-muted">{m.role}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </Modal>
  )
}
