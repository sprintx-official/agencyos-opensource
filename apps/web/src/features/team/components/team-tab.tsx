import { useState } from 'react'
import { useAuthStore } from '@/shared/lib/auth'
import { roleBadge, userStatusBadge as statusBadge } from '@/shared/lib/constants'
import { UserAvatar } from '@/shared/components/user-avatar'
import type { User } from '@agencyos/types'
import { useSetUserStatus, useTeamUsers } from '../hooks/use-team'
import { TeamContextMenu } from './team-context-menu'
import { EditMemberModal } from './edit-member-modal'
import { InviteForm } from './invite-form'
import { SetPasswordPopover } from './set-password-popover'
import { ShiftCell } from './shift-pill'
import { ManageClientProjectsModal } from './manage-client-projects-modal'
import { ManageClientChatContactsModal } from './manage-client-chat-contacts-modal'
import { useActiveShifts } from '@/features/attendance/hooks/use-shifts'
import { isSystemAccount } from '../lib/system-account'
import { TeamsTab } from '@/features/teams/components/teams-tab'

export function TeamTab() {
  const [roleFilter, setRoleFilter] = useState<string>('ALL')
  const [editingUser, setEditingUser] = useState<User | null>(null)
  const [ctxMenu, setCtxMenu] = useState<{ x: number; y: number; user: User } | null>(null)
  const [passwordTarget, setPasswordTarget] = useState<{ user: User; x: number; y: number } | null>(
    null,
  )
  const [manageClient, setManageClient] = useState<User | null>(null)
  const [manageClientChat, setManageClientChat] = useState<User | null>(null)

  const viewerRole = useAuthStore((s) => s.user?.role) || 'BUILDER'
  const canManageShifts = viewerRole === 'OWNER' || viewerRole === 'HR'

  const {
    data: activeShifts = [],
    isLoading: shiftsLoading,
    isError: shiftsError,
  } = useActiveShifts()

  const { data: users = [], isLoading } = useTeamUsers()
  const statusMutation = useSetUserStatus()

  const [showInactive, setShowInactive] = useState(false)

  const visibleBase = users.filter((u) => !isSystemAccount(u))
  const inactiveCount = visibleBase.filter((u) => u.status === 'INACTIVE').length
  const pool = showInactive ? visibleBase : visibleBase.filter((u) => u.status !== 'INACTIVE')
  // Custom-role accounts are stored as builders but listed apart from them.
  const filterKey = (u: User) => (u.accessRole ? 'CUSTOM' : u.role)
  const filteredUsers =
    roleFilter === 'ALL' ? pool : pool.filter((u) => filterKey(u) === roleFilter)
  const isClientTab = roleFilter === 'CLIENT'

  const countFor = (key: string) =>
    key === 'ALL' ? pool.length : pool.filter((u) => filterKey(u) === key).length

  const filters = [
    { key: 'ALL', label: 'All' },
    { key: 'OWNER', label: 'Owners' },
    { key: 'BD', label: 'BDs' },
    { key: 'BD_MANAGER', label: 'BD Managers' },
    { key: 'BUILDER', label: 'Builders' },
    { key: 'TEAM_LEAD', label: 'Team Leads' },
    { key: 'HR', label: 'HR' },
    { key: 'CUSTOM', label: 'Custom roles' },
    { key: 'CLIENT', label: 'Clients' },
  ]

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-end">
        <button
          onClick={() => {
            document.getElementById('invite-section')?.scrollIntoView({ behavior: 'smooth' })
            document.getElementById('invite-email')?.focus({ preventScroll: true })
          }}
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
          Invite Member
        </button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1">
          {filters.map((f) => (
            <button
              key={f.key}
              onClick={() => setRoleFilter(f.key)}
              className={`px-3 py-1 rounded-md text-sm font-medium transition-colors ${
                roleFilter === f.key ? 'bg-ink text-surface' : 'text-muted hover:bg-warm'
              }`}
            >
              {f.label} <span className="opacity-60">{countFor(f.key)}</span>
            </button>
          ))}
        </div>
        <button
          onClick={() => setShowInactive((v) => !v)}
          aria-pressed={showInactive}
          className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
            showInactive
              ? 'border-ink/30 bg-warm text-ink'
              : 'border-border text-muted hover:bg-warm'
          }`}
        >
          {showInactive ? 'Hide' : 'Show'} inactive ({inactiveCount})
        </button>
      </div>

      <div className="bg-white border border-border rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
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
          ) : (
            <table className="w-full text-sm min-w-[500px]">
              <thead>
                <tr className="border-b border-border bg-surface">
                  <th className="text-left px-4 py-2 text-xs font-medium text-muted uppercase tracking-wide">
                    Name
                  </th>
                  <th className="text-left px-4 py-2 text-xs font-medium text-muted uppercase tracking-wide">
                    Email
                  </th>
                  <th className="text-left px-4 py-2 text-xs font-medium text-muted uppercase tracking-wide">
                    Role
                  </th>
                  <th className="text-left px-4 py-2 text-xs font-medium text-muted uppercase tracking-wide">
                    Status
                  </th>
                  {isClientTab ? (
                    <th className="text-left px-4 py-2 text-xs font-medium text-muted uppercase tracking-wide">
                      Account
                    </th>
                  ) : (
                    <th className="text-left px-4 py-2 text-xs font-medium text-muted uppercase tracking-wide">
                      Shift
                    </th>
                  )}
                  <th className="text-left px-4 py-2 text-xs font-medium text-muted uppercase tracking-wide">
                    Joined
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredUsers.map((user) => {
                  const role = roleBadge[user.role] || roleBadge.BUILDER
                  const status = statusBadge[user.status] || statusBadge.ACTIVE

                  return (
                    <tr
                      key={user.id}
                      className={`hover:bg-warm transition-colors cursor-default ${user.status === 'INACTIVE' ? 'opacity-70' : ''}`}
                      onContextMenu={(e) => {
                        e.preventDefault()
                        setCtxMenu({ x: e.clientX, y: e.clientY, user })
                      }}
                    >
                      <td className="px-4 py-2">
                        <div className="flex items-center gap-2.5">
                          <UserAvatar
                            name={`${user.firstName} ${user.lastName}`}
                            src={user.avatarUrl}
                            userId={user.id}
                            size="sm"
                            className={user.status === 'INACTIVE' ? 'opacity-60' : undefined}
                          />
                          <div className="flex flex-col leading-tight">
                            <span className="font-medium text-ink">
                              {user.firstName} {user.lastName}
                            </span>
                            {user.designation && (
                              <span className="text-xs text-muted">{user.designation}</span>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-2 text-muted">{user.email}</td>
                      <td className="px-4 py-2">
                        <span
                          title={user.accessRole?.name}
                          className={`inline-block max-w-40 truncate align-middle ${role.bg} ${role.text} text-xs font-medium px-2.5 py-1 rounded-full`}
                        >
                          {user.accessRole?.name ?? role.label}
                        </span>
                      </td>
                      <td className="px-4 py-2">
                        <span
                          className={`${status.bg} ${status.text} text-xs font-medium px-2 py-0.5 rounded-full`}
                        >
                          {status.label}
                        </span>
                      </td>
                      {isClientTab ? (
                        <td className="px-4 py-2 text-muted">{user.clientAccount?.name ?? '—'}</td>
                      ) : (
                        <td className="px-4 py-2">
                          <ShiftCell
                            userId={user.id}
                            shift={user.shift}
                            activeShifts={activeShifts}
                            shiftsLoading={shiftsLoading}
                            shiftsError={shiftsError}
                            canAssign={canManageShifts}
                          />
                        </td>
                      )}
                      <td className="px-4 py-2 text-muted">
                        {new Date(user.createdAt).toLocaleDateString('en-US', {
                          month: 'short',
                          year: 'numeric',
                        })}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          )}
        </div>

        <div className="px-4 py-2 border-t border-border bg-surface">
          <p className="text-xs text-muted">
            Showing {filteredUsers.length} members — right-click to edit
          </p>
        </div>
      </div>

      {viewerRole === 'OWNER' && <TeamsTab />}

      <InviteForm />

      {ctxMenu && (
        <TeamContextMenu
          x={ctxMenu.x}
          y={ctxMenu.y}
          user={ctxMenu.user}
          viewerRole={viewerRole}
          onClose={() => setCtxMenu(null)}
          onEdit={() => setEditingUser(ctxMenu.user)}
          onSetPassword={() =>
            setPasswordTarget({ user: ctxMenu.user, x: ctxMenu.x, y: ctxMenu.y })
          }
          onToggleStatus={() =>
            statusMutation.mutate({
              id: ctxMenu.user.id,
              status: ctxMenu.user.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE',
            })
          }
          onManageClientProjects={() => setManageClient(ctxMenu.user)}
          onManageClientChatContacts={
            viewerRole === 'OWNER' || viewerRole === 'HR'
              ? () => setManageClientChat(ctxMenu.user)
              : undefined
          }
        />
      )}

      {passwordTarget && (
        <SetPasswordPopover
          userId={passwordTarget.user.id}
          userName={`${passwordTarget.user.firstName} ${passwordTarget.user.lastName}`}
          x={passwordTarget.x}
          y={passwordTarget.y}
          onClose={() => setPasswordTarget(null)}
        />
      )}

      {editingUser && <EditMemberModal user={editingUser} onClose={() => setEditingUser(null)} />}

      {manageClient && (
        <ManageClientProjectsModal user={manageClient} onClose={() => setManageClient(null)} />
      )}

      {manageClientChat && (
        <ManageClientChatContactsModal
          user={manageClientChat}
          onClose={() => setManageClientChat(null)}
        />
      )}
    </div>
  )
}
