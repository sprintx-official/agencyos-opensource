import { useState, type MouseEvent } from 'react'
import type { ProjectMemberInfo } from '@agencyos/types'
import { useAuthStore } from '@/shared/lib/auth'
import { UserAvatar } from '@/shared/components/user-avatar'
import { memberRoleColors } from '@/shared/lib/constants'
import { ProjectMemberContextMenu } from './project-member-context-menu'
import { canRemoveProjectMember } from './project-member-permissions'

interface ProjectMemberRowProps {
  projectId: string
  member: ProjectMemberInfo
  canManage: boolean
}

export function ProjectMemberRow({ projectId, member, canManage }: ProjectMemberRowProps) {
  const [menuPosition, setMenuPosition] = useState<{ x: number; y: number } | null>(null)
  const currentUserId = useAuthStore((s) => s.user?.id)
  const canRemove = canManage && canRemoveProjectMember(member.userId, currentUserId)
  const name = member.user ? `${member.user.firstName} ${member.user.lastName}` : 'Unknown User'
  const email = member.user?.email || ''
  const role = memberRoleColors[member.role] || {
    bg: 'bg-gray-100',
    text: 'text-gray-600',
  }

  const openFromContextMenu = (event: MouseEvent<HTMLDivElement>) => {
    if (!canRemove) return
    event.preventDefault()
    setMenuPosition({ x: event.clientX, y: event.clientY })
  }

  const openFromTrigger = (event: MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation()
    const rect = event.currentTarget.getBoundingClientRect()
    setMenuPosition({ x: rect.right, y: rect.bottom + 4 })
  }

  return (
    <div
      data-project-member-id={member.id}
      className={`flex items-center gap-4 px-5 py-3.5 ${canRemove ? 'cursor-context-menu' : ''}`}
      onContextMenu={canRemove ? openFromContextMenu : undefined}
    >
      <UserAvatar name={name} src={member.user?.avatarUrl} userId={member.user?.id} size="md" />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <p className="text-sm font-medium">{name}</p>
          <span
            className={`rounded-full px-1.5 py-0.5 text-[10px] font-medium ${role.bg} ${role.text}`}
          >
            {member.role.replace(/_/g, ' ')}
          </span>
        </div>
        {email && <p className="mt-0.5 text-xs text-muted">{email}</p>}
      </div>
      {canRemove && (
        <button
          type="button"
          aria-label={`Manage ${name}`}
          aria-haspopup="menu"
          onClick={openFromTrigger}
          className="rounded-lg p-2 text-muted transition-colors hover:bg-warm hover:text-ink"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <circle cx="5" cy="12" r="1.5" />
            <circle cx="12" cy="12" r="1.5" />
            <circle cx="19" cy="12" r="1.5" />
          </svg>
        </button>
      )}
      {menuPosition && (
        <ProjectMemberContextMenu
          projectId={projectId}
          memberId={member.id}
          userName={name}
          position={menuPosition}
          onClose={() => setMenuPosition(null)}
        />
      )}
    </div>
  )
}
