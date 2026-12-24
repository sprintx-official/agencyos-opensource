import { useState } from 'react'
import { Link } from 'react-router'
import { useCanSee } from '@/shared/lib/access'
import { NamesOnlyList } from './names-only-list'
import { useAccountProjects } from '@/features/accounts/api'
import { projectStatusBadge, deliverableStatusColors } from '@/shared/lib/constants'
import { Money } from '@/shared/components/money'
import { ProjectFormDialog } from '@/features/projects/components/project-form-dialog'

interface DeliverableRow {
  id: string
  name: string
  status: string
  startDate: string | null
  endDate: string | null
  order: number
  budget: string | null
  billingType: string
  realDeadline: string | null
  salesChannel: { id: string; name: string; platform: string } | null
  assignedTo: { id: string; firstName: string; lastName: string } | null
}

interface ProjectRow {
  id: string
  name: string
  status: string
  createdAt: string
  members: { user: { id: string; firstName: string; lastName: string }; role: string }[]
  deliverables: DeliverableRow[]
  _count: { deliverables: number }
}

export function ProjectsTab({ accountId }: { accountId: string }) {
  const full = useCanSee()({ path: '/projects' })
  return full ? <ProjectRows accountId={accountId} /> : <ProjectNames accountId={accountId} />
}

function ProjectNames({ accountId }: { accountId: string }) {
  const { data = [] } = useAccountProjects<Pick<ProjectRow, 'id' | 'name'>>(accountId)
  return <NamesOnlyList names={data.map((project) => project.name)} empty="No projects yet" />
}

function ProjectRows({ accountId }: { accountId: string }) {
  const [showCreate, setShowCreate] = useState(false)
  const [expandedProjects, setExpandedProjects] = useState<Set<string>>(new Set())

  const toggleExpand = (id: string) => {
    setExpandedProjects((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const { data: projects = [], isLoading } = useAccountProjects<ProjectRow>(accountId)

  if (isLoading) {
    return (
      <div className="flex items-center justify-center p-8">
        <div className="w-6 h-6 border-2 border-border border-t-ink rounded-full animate-spin" />
      </div>
    )
  }

  if (projects.length === 0) {
    return (
      <>
        <div className="bg-white border border-border rounded-xl p-12 text-center">
          <p className="text-muted text-sm mb-4">No projects yet</p>
          <button
            data-manage="accounts"
            onClick={() => setShowCreate(true)}
            className="bg-accent text-surface rounded-lg px-4 py-2 text-sm font-medium hover:bg-accent/90 transition-colors"
          >
            New Project
          </button>
        </div>
        <ProjectFormDialog
          open={showCreate}
          onClose={() => setShowCreate(false)}
          defaultAccountId={accountId}
        />
      </>
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <button
          data-manage="accounts"
          onClick={() => setShowCreate(true)}
          className="flex items-center gap-1.5 bg-accent text-surface text-sm font-medium px-4 py-1.5 rounded-lg hover:bg-accent/90 transition-colors"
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
          New Project
        </button>
      </div>
      <div className="bg-white border border-border rounded-xl overflow-x-auto">
        <div className="grid grid-cols-[auto_2fr_1fr_1fr_auto] gap-4 px-5 py-3 border-b border-border bg-surface min-w-[750px]">
          <div className="w-5" />
          <p className="text-[11px] text-muted uppercase tracking-wider font-medium">Project</p>
          <p className="text-[11px] text-muted uppercase tracking-wider font-medium">Status</p>
          <p className="text-[11px] text-muted uppercase tracking-wider font-medium">Team</p>
          <p className="text-[11px] text-muted uppercase tracking-wider font-medium">
            Deliverables
          </p>
        </div>
        {projects.map((project) => {
          const status = projectStatusBadge[project.status] || projectStatusBadge.PENDING
          const isExpanded = expandedProjects.has(project.id)
          const hasDeliverables = project.deliverables.length > 0
          return (
            <div key={project.id} className="border-b border-border">
              <div className="grid grid-cols-[auto_2fr_1fr_1fr_auto] gap-4 px-5 py-4 items-center hover:bg-warm transition-colors min-w-[750px]">
                <button
                  onClick={() => hasDeliverables && toggleExpand(project.id)}
                  className={`w-5 h-5 flex items-center justify-center rounded text-muted transition-transform ${hasDeliverables ? 'hover:text-ink cursor-pointer' : 'opacity-30 cursor-default'} ${isExpanded ? 'rotate-90' : ''}`}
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
                    <polyline points="9 18 15 12 9 6" />
                  </svg>
                </button>
                <Link
                  to={`/projects/${project.id}`}
                  className="text-sm font-medium hover:underline no-underline text-ink"
                >
                  {project.name}
                </Link>
                <div>
                  <span
                    className={`text-[11px] px-2 py-0.5 rounded-full font-medium ${status.bg} ${status.text}`}
                  >
                    {status.label}
                  </span>
                </div>
                <div className="flex -space-x-1.5">
                  {project.members.slice(0, 3).map((m) => (
                    <div
                      key={m.user.id}
                      className="w-6 h-6 rounded-full bg-warm border-2 border-white flex items-center justify-center text-[10px] font-medium text-accent"
                      title={`${m.user.firstName} ${m.user.lastName}`}
                    >
                      {m.user.firstName[0]}
                      {m.user.lastName[0]}
                    </div>
                  ))}
                  {project.members.length > 3 && (
                    <div className="w-6 h-6 rounded-full bg-warm border-2 border-white flex items-center justify-center text-[10px] text-muted">
                      +{project.members.length - 3}
                    </div>
                  )}
                  {project.members.length === 0 && <span className="text-xs text-muted">—</span>}
                </div>
                <div>
                  <span className="text-sm text-muted">{project._count.deliverables}</span>
                </div>
              </div>

              {isExpanded && hasDeliverables && (
                <div className="bg-warm/30 border-t border-border px-5 py-2 min-w-[750px]">
                  <div className="ml-9 space-y-1">
                    {project.deliverables.map((d) => {
                      const dStatus =
                        deliverableStatusColors[d.status] || deliverableStatusColors.PENDING
                      const deadlineMs = d.realDeadline
                        ? new Date(d.realDeadline).getTime() - Date.now()
                        : null
                      const isOverdue = deadlineMs !== null && deadlineMs < 0
                      const isUrgent =
                        deadlineMs !== null && deadlineMs >= 0 && deadlineMs < 48 * 60 * 60 * 1000
                      return (
                        <div
                          key={d.id}
                          className="flex items-center gap-3 py-1.5 px-3 rounded-lg hover:bg-white/60 transition-colors"
                        >
                          <div className={`w-1.5 h-1.5 rounded-full shrink-0 ${dStatus.dot}`} />
                          <span className="text-sm flex-1">{d.name}</span>
                          <span
                            className={`text-[10px] px-1.5 py-0.5 rounded-full font-medium ${dStatus.bg} ${dStatus.text}`}
                          >
                            {dStatus.label}
                          </span>
                          {d.budget && (
                            <Money amount={d.budget} className="text-[11px] text-muted" />
                          )}
                          {d.realDeadline && (
                            <span
                              className={`text-[11px] ${isOverdue ? 'text-red-600 font-medium' : isUrgent ? 'text-amber-600 font-medium' : 'text-muted'}`}
                            >
                              {new Date(d.realDeadline).toLocaleDateString()}
                            </span>
                          )}
                          {d.assignedTo && (
                            <div
                              className="w-5 h-5 rounded-full bg-warm flex items-center justify-center text-[9px] font-medium text-accent shrink-0"
                              title={`${d.assignedTo.firstName} ${d.assignedTo.lastName}`}
                            >
                              {d.assignedTo.firstName[0]}
                              {d.assignedTo.lastName[0]}
                            </div>
                          )}
                        </div>
                      )
                    })}
                  </div>
                </div>
              )}
            </div>
          )
        })}
      </div>
      <ProjectFormDialog
        open={showCreate}
        onClose={() => setShowCreate(false)}
        defaultAccountId={accountId}
      />
    </div>
  )
}
