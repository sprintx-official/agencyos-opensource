import { useState } from 'react'
import { useAccountSidebarActivity } from '@/features/accounts/api'
import { UserAvatar } from '@/shared/components/user-avatar'
import { relativeTimestamp } from '@/features/conversations/types'
import { TeamMemberContextMenu } from './team-member-context-menu'
import { AccountTeamDialog } from './account-team-dialog'
import type { Account } from '@agencyos/types'

interface ActivityEntry {
  id: string
  action: string
  description: string
  createdAt: string
  user: { id: string; firstName: string; lastName: string }
}

interface ContextMenu {
  userId: string
  userName: string
  x: number
  y: number
}

export function AccountSidebar({ account }: { account: Account }) {
  // Creator is rendered separately, so drop them from assignments.
  const assignments = (account.assignments || []).filter((a) => a.user.id !== account.createdById)
  const [showAddMember, setShowAddMember] = useState(false)
  const [contextMenu, setContextMenu] = useState<ContextMenu | null>(null)

  const { data: activityData } = useAccountSidebarActivity<ActivityEntry>(account.id)

  const activityEntries = activityData?.data || []

  return (
    <div className="space-y-6">
      <div className="bg-white border border-border rounded-xl">
        <div className="flex items-center justify-between px-5 py-4 border-b border-border">
          <h3 className="text-xl" style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}>
            Team
          </h3>
          <button
            data-manage="accounts"
            onClick={() => setShowAddMember(true)}
            className="text-xs text-muted hover:text-ink transition-colors flex items-center gap-1"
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
            >
              <line x1="12" y1="5" x2="12" y2="19" />
              <line x1="5" y1="12" x2="19" y2="12" />
            </svg>
            Add
          </button>
        </div>

        {assignments.length === 0 && !account.createdBy ? (
          <div className="px-5 py-8 text-center">
            <p className="text-muted text-sm">No team members assigned</p>
          </div>
        ) : (
          <div className="divide-y divide-border">
            {account.createdBy && (
              <div className="px-5 py-3 flex items-center gap-3">
                <UserAvatar
                  name={`${account.createdBy.firstName} ${account.createdBy.lastName}`}
                  src={account.createdBy.avatarUrl}
                  userId={account.createdBy.id}
                  size="md"
                />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium">
                    {account.createdBy.firstName} {account.createdBy.lastName}
                  </p>
                  <p className="text-[10px] text-muted">Creator</p>
                </div>
              </div>
            )}
            {assignments.map((a) => (
              <div
                key={a.id}
                className="px-5 py-3 flex items-center gap-3 cursor-context-menu"
                onContextMenu={(e) => {
                  e.preventDefault()
                  setContextMenu({
                    userId: a.user.id,
                    userName: `${a.user.firstName} ${a.user.lastName}`,
                    x: e.clientX,
                    y: e.clientY,
                  })
                }}
              >
                <UserAvatar
                  name={`${a.user.firstName} ${a.user.lastName}`}
                  src={a.user.avatarUrl}
                  userId={a.user.id}
                  size="md"
                />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium">
                    {a.user.firstName} {a.user.lastName}
                  </p>
                  <p className="text-[10px] text-muted">{a.user.role}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="bg-white border border-border rounded-xl">
        <div className="px-5 py-4 border-b border-border">
          <h3 className="text-xl" style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}>
            Activity
          </h3>
        </div>
        {activityEntries.length === 0 ? (
          <div className="px-5 py-8 text-center">
            <p className="text-muted text-sm">No activity yet</p>
          </div>
        ) : (
          <div className="px-5 py-3 space-y-0">
            {activityEntries.map((entry, i) => (
              <div key={entry.id} className="flex gap-3">
                <div className="flex flex-col items-center">
                  <div className="w-2 h-2 rounded-full bg-border mt-2 shrink-0" />
                  {i < activityEntries.length - 1 && <div className="w-px flex-1 bg-border" />}
                </div>
                <div className="pb-4 min-w-0">
                  <p className="text-sm">{entry.description}</p>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className="text-[10px] text-muted">
                      {entry.user.firstName} {entry.user.lastName}
                    </span>
                    <span className="text-[10px] text-muted">
                      {relativeTimestamp(entry.createdAt)}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {showAddMember && (
        <AccountTeamDialog account={account} onClose={() => setShowAddMember(false)} />
      )}

      {contextMenu && (
        <TeamMemberContextMenu
          accountId={account.id}
          userId={contextMenu.userId}
          userName={contextMenu.userName}
          position={{ x: contextMenu.x, y: contextMenu.y }}
          onClose={() => setContextMenu(null)}
        />
      )}
    </div>
  )
}
