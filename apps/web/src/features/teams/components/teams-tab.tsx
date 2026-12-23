import { useState } from 'react'
import { useAuthStore } from '@/shared/lib/auth'
import { UserAvatar } from '@/shared/components/user-avatar'
import type { TeamInfo } from '@agencyos/types'
import { useTeamsQuery } from '../hooks/use-teams-query'
import { useTeamMutations } from '../hooks/use-team-mutations'
import { TeamAvatar } from './team-avatar'
import { TeamForm } from './team-form'
import { TeamContextMenu } from './team-context-menu'
import { TeamDetailModal } from './team-detail-modal'
import { DeleteTeamConfirm } from './delete-team-confirm'

export function TeamsTab() {
  const isOwner = useAuthStore((s) => s.user?.role) === 'OWNER'
  const { data: teams = [], isLoading } = useTeamsQuery()
  const { deleteTeam } = useTeamMutations()

  const [showForm, setShowForm] = useState(false)
  const [editingTeam, setEditingTeam] = useState<TeamInfo | null>(null)
  const [detailTeam, setDetailTeam] = useState<TeamInfo | null>(null)
  const [confirmTeam, setConfirmTeam] = useState<TeamInfo | null>(null)
  const [ctxMenu, setCtxMenu] = useState<{ x: number; y: number; team: TeamInfo } | null>(null)

  const openCreate = () => {
    setEditingTeam(null)
    setShowForm(true)
  }
  const openEdit = (team: TeamInfo) => {
    setEditingTeam(team)
    setShowForm(true)
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-semibold text-ink">Teams</h2>
        {isOwner && (
          <button
            onClick={openCreate}
            className="flex items-center gap-2 bg-accent text-surface text-sm font-medium px-4 py-2 rounded-md hover:bg-accent/90 transition-colors"
          >
            <svg
              className="w-4 h-4"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              viewBox="0 0 24 24"
            >
              <path d="M12 5v14M5 12h14" />
            </svg>
            New Team
          </button>
        )}
      </div>

      <div className="bg-white border border-border rounded-lg overflow-hidden">
        {isLoading ? (
          <div className="flex items-center justify-center p-8">
            <svg className="animate-spin h-6 w-6 text-muted" viewBox="0 0 24 24">
              <circle
                className="opacity-25"
                cx="12"
                cy="12"
                r="10"
                stroke="currentColor"
                strokeWidth="4"
                fill="none"
              />
              <path
                className="opacity-75"
                fill="currentColor"
                d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
              />
            </svg>
          </div>
        ) : teams.length === 0 ? (
          <div className="px-5 py-10 text-center">
            <p className="text-sm text-muted">No teams yet.</p>
            {isOwner && (
              <p className="text-xs text-muted mt-1">
                Create a team to group people and filter work by team.
              </p>
            )}
          </div>
        ) : (
          <ul className="divide-y divide-border">
            {teams.map((team) => (
              <li
                key={team.id}
                className="flex items-center gap-4 px-5 py-4 hover:bg-warm transition-colors cursor-pointer"
                onClick={() => setDetailTeam(team)}
                onContextMenu={(e) => {
                  if (!isOwner) return
                  e.preventDefault()
                  setCtxMenu({ x: e.clientX, y: e.clientY, team })
                }}
              >
                <TeamAvatar name={team.name} size="lg" />
                <div className="min-w-0 flex-1">
                  <p className="font-medium text-ink truncate">{team.name}</p>
                  <div className="flex items-center gap-1.5 mt-1 text-xs text-muted">
                    <UserAvatar
                      name={`${team.teamLead.firstName} ${team.teamLead.lastName}`}
                      src={team.teamLead.avatarUrl}
                      size="xs"
                    />
                    <span>
                      {team.teamLead.firstName} {team.teamLead.lastName} · Lead
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <div className="flex -space-x-2">
                    {team.members.slice(0, 5).map((m) => (
                      <UserAvatar
                        key={m.id}
                        name={`${m.firstName} ${m.lastName}`}
                        src={m.avatarUrl}
                        size="sm"
                        className="ring-2 ring-white"
                      />
                    ))}
                  </div>
                  <span className="text-xs text-muted whitespace-nowrap">
                    {team.members.length} {team.members.length === 1 ? 'member' : 'members'}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}

        {teams.length > 0 && isOwner && (
          <div className="px-5 py-3 border-t border-border bg-surface">
            <p className="text-xs text-muted">
              Click a team for details · right-click to edit or delete
            </p>
          </div>
        )}
      </div>

      {detailTeam && <TeamDetailModal team={detailTeam} onClose={() => setDetailTeam(null)} />}

      {showForm && <TeamForm team={editingTeam ?? undefined} onClose={() => setShowForm(false)} />}

      {confirmTeam && (
        <DeleteTeamConfirm
          teamName={confirmTeam.name}
          onCancel={() => setConfirmTeam(null)}
          onConfirm={() => {
            deleteTeam.mutate(confirmTeam.id)
            setConfirmTeam(null)
          }}
        />
      )}

      {ctxMenu && (
        <TeamContextMenu
          x={ctxMenu.x}
          y={ctxMenu.y}
          teamName={ctxMenu.team.name}
          onClose={() => setCtxMenu(null)}
          onEdit={() => openEdit(ctxMenu.team)}
          onDelete={() => setConfirmTeam(ctxMenu.team)}
        />
      )}
    </div>
  )
}
