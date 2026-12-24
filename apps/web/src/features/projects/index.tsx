import { useState, useEffect } from 'react'
import { isBdEquivalent } from '@agencyos/types'
import { Link } from 'react-router'
import { useAuthStore } from '@/shared/lib/auth'
import { useChatStore } from '@/shared/lib/chat-store'
import { projectStatusBadge as statusBadge } from '@/shared/lib/constants'
import { getAvatarColor, getInitials, timeAgo } from '@/shared/lib/utils'
import { PhotoTile } from './components/photo-tile'
import { UserAvatar } from '@/shared/components/user-avatar'
import { ProjectFormDialog } from '@/features/projects/components/project-form-dialog'
import { useProjectsList } from '@/features/projects/api/projects'
import { ProjectsViewToggle } from '@/features/projects/components/projects-view-toggle'

export function Projects() {
  const [statusFilter, setStatusFilter] = useState<string>('ACTIVE')
  const [searchInput, setSearchInput] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  const [showCreate, setShowCreate] = useState(false)
  const userRole = useAuthStore((s) => s.user?.role)
  const storeUnread = useChatStore((s) => s.projectUnreadCounts)

  useEffect(() => {
    const timer = setTimeout(() => setSearchQuery(searchInput), 300)
    return () => clearTimeout(timer)
  }, [searchInput])

  const { data: allProjects = [], isLoading } = useProjectsList('ALL', searchQuery)

  const isClosed = (status: string) => status === 'COMPLETED' || status === 'CANCELLED'
  const statusCounts: Record<string, number> = {
    ACTIVE: allProjects.filter((p) => !isClosed(p.status)).length,
    IN_PROGRESS: allProjects.filter((p) => p.status === 'IN_PROGRESS').length,
    REVIEW: allProjects.filter((p) => p.status === 'REVIEW').length,
    PENDING: allProjects.filter((p) => p.status === 'PENDING').length,
    ON_HOLD: allProjects.filter((p) => p.status === 'ON_HOLD').length,
    COMPLETED: allProjects.filter((p) => isClosed(p.status)).length,
    ALL: allProjects.length,
  }

  const projects = allProjects
    .filter((p) => {
      if (statusFilter === 'ALL') return true
      if (statusFilter === 'ACTIVE') return !isClosed(p.status)
      if (statusFilter === 'COMPLETED') return isClosed(p.status)
      return p.status === statusFilter
    })
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())

  const statusFilters = [
    { key: 'ACTIVE', label: 'Active' },
    { key: 'IN_PROGRESS', label: 'In Progress' },
    { key: 'REVIEW', label: 'Review' },
    { key: 'PENDING', label: 'Pending' },
    { key: 'ON_HOLD', label: 'On Hold' },
    { key: 'COMPLETED', label: 'Completed' },
    { key: 'ALL', label: 'All' },
  ]

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          <h1
            className="text-2xl md:text-3xl text-ink leading-tight"
            style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}
          >
            Projects
          </h1>
          <ProjectsViewToggle />
        </div>
        <div className="flex items-center gap-3">
          <div className="relative">
            <svg
              className="absolute left-3 top-1/2 -translate-y-1/2 text-muted"
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
            <input
              type="text"
              placeholder="Search projects..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className="pl-9 pr-4 py-1.5 text-sm border border-border rounded-lg bg-white focus:outline-none focus:border-ink/40 focus:ring-1 focus:ring-ink/10 placeholder:text-muted w-full sm:w-56 transition-all"
            />
          </div>
          {(userRole === 'OWNER' || isBdEquivalent(userRole)) && (
            <button
              data-manage="projects"
              onClick={() => setShowCreate(true)}
              className="flex items-center gap-2 bg-accent text-surface text-sm font-medium px-4 py-1.5 rounded-lg hover:bg-accent/90 transition-colors"
            >
              <svg
                className="w-3.5 h-3.5"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                viewBox="0 0 24 24"
              >
                <path d="M12 5v14M5 12h14" />
              </svg>
              Create Project
            </button>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1">
        {statusFilters.map((f) => (
          <button
            key={f.key}
            onClick={() => setStatusFilter(f.key)}
            className={`px-4 py-1.5 rounded-lg text-sm font-medium transition-colors focus-visible:ring-2 focus-visible:ring-accent/50 focus-visible:outline-none ${
              statusFilter === f.key ? 'bg-ink text-surface' : 'text-muted hover:bg-warm'
            }`}
          >
            {f.label}
            <span
              className={`ml-1.5 text-xs font-normal ${
                statusFilter === f.key ? 'text-surface/60' : 'text-muted'
              }`}
            >
              {statusCounts[f.key]}
            </span>
          </button>
        ))}
      </div>

      <div className="bg-white border border-border rounded-xl overflow-x-auto">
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
          <>
            <div className="grid grid-cols-[2fr_1fr] md:grid-cols-[minmax(0,2.5fr)_110px_120px_90px_80px] gap-4 px-4 py-2 border-b border-border bg-surface md:min-w-[720px]">
              <p className="text-[11px] text-muted uppercase tracking-wider font-medium">Project</p>
              <p className="text-[11px] text-muted uppercase tracking-wider font-medium">Status</p>
              <p className="hidden md:block text-[11px] text-muted uppercase tracking-wider font-medium">
                Deliverables
              </p>
              <p className="hidden md:block text-[11px] text-muted uppercase tracking-wider font-medium">
                Team
              </p>
              <p className="hidden md:block text-[11px] text-muted uppercase tracking-wider font-medium">
                Updated
              </p>
            </div>

            {!isLoading && projects.length === 0 && (
              <div className="flex flex-col items-center justify-center py-16 text-muted">
                <p className="text-lg font-medium">No projects found</p>
                <p className="text-sm mt-1">Try adjusting your search or filters</p>
              </div>
            )}
            {projects.map((project) => {
              const status = statusBadge[project.status] || statusBadge.PENDING
              const initials = getInitials(project.name)
              const colorClass = getAvatarColor(project.name)
              const mp = project.deliverableProgress
              const progressPct = mp && mp.total > 0 ? (mp.completed / mp.total) * 100 : 0
              const members = project.members || []
              const visibleMembers = members.slice(0, 3)
              const extraCount = members.length - 3

              return (
                <Link
                  key={project.id}
                  to={`/projects/${project.id}`}
                  className="grid grid-cols-[2fr_1fr] md:grid-cols-[minmax(0,2.5fr)_110px_120px_90px_80px] gap-4 px-4 py-1.5 border-b border-border items-center cursor-pointer no-underline text-ink hover:bg-warm transition-colors md:min-w-[720px]"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <PhotoTile
                      src={project.avatarUrl}
                      alt={project.name}
                      className={`w-7 h-7 rounded-lg flex items-center justify-center text-[10px] font-semibold shrink-0 ${colorClass}`}
                    >
                      {initials}
                    </PhotoTile>
                    <div className="flex min-w-0 items-baseline gap-2">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <p className="text-sm font-medium truncate">{project.name}</p>
                        {(() => {
                          const serverUnread =
                            (project as { unreadCount?: number }).unreadCount ?? 0
                          const clientUnread = storeUnread[project.id] ?? 0
                          const unread = Math.max(serverUnread, clientUnread)
                          if (unread === 0) return null
                          return (
                            <span className="text-[10px] bg-red-500 text-white rounded-full px-1.5 min-w-[18px] text-center font-medium leading-4">
                              {unread > 9 ? '9+' : unread}
                            </span>
                          )
                        })()}
                      </div>
                      {project.account && (
                        <p className="text-xs text-muted truncate">{project.account.name}</p>
                      )}
                    </div>
                  </div>

                  <div>
                    <span
                      className={`text-[11px] px-2 py-0.5 rounded-full font-medium ${status.bg} ${status.text}`}
                    >
                      {status.label}
                    </span>
                  </div>

                  <div className="hidden md:flex items-center gap-2">
                    {mp && mp.total > 0 ? (
                      <>
                        <div className="w-14 h-1.5 rounded-full bg-border">
                          <div
                            className="h-1.5 rounded-full bg-tag-green-text transition-all"
                            style={{ width: `${progressPct}%` }}
                          />
                        </div>
                        <span className="text-xs text-muted tabular-nums">
                          {mp.completed}/{mp.total}
                        </span>
                      </>
                    ) : (
                      <span className="text-xs text-muted">&mdash;</span>
                    )}
                  </div>

                  <div className="hidden md:flex items-center">
                    <div className="flex -space-x-2">
                      {visibleMembers.map((member) => {
                        const memberName = member.user
                          ? `${member.user.firstName} ${member.user.lastName}`
                          : 'User'
                        return (
                          <UserAvatar
                            key={member.id}
                            name={memberName}
                            src={member.user?.avatarUrl}
                            userId={member.user?.id}
                            size="sm"
                            className="ring-2 ring-white"
                          />
                        )
                      })}
                    </div>
                    {extraCount > 0 && (
                      <span className="ml-1.5 text-xs text-muted font-medium">+{extraCount}</span>
                    )}
                    {members.length === 0 && <span className="text-xs text-muted">&mdash;</span>}
                  </div>

                  <span className="hidden md:block text-xs text-muted">
                    {project.updatedAt ? timeAgo(project.updatedAt) : '\u2014'}
                  </span>
                </Link>
              )
            })}
          </>
        )}
      </div>

      <p className="text-xs text-muted px-1">Showing {projects.length} projects</p>

      <ProjectFormDialog open={showCreate} onClose={() => setShowCreate(false)} />
    </div>
  )
}
