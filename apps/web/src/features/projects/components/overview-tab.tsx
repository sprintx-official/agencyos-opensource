import { Link } from 'react-router'
import { isBdEquivalent } from '@agencyos/types'
import type { ReactNode } from 'react'
import { getAvatarColor, getInitials } from '@/shared/lib/utils'
import { PhotoTile } from './photo-tile'
import { ProjectPhotoButton } from './project-photo-button'
import { projectStatusBadge as statusColors } from '@/shared/lib/constants'
import type { Project, DeliverableInfo, ProjectMemberInfo } from '@agencyos/types'
import { ProjectSidebar } from './project-sidebar'
import { HoursBurnCard } from './hours-burn-card'
import { ProjectRepositoriesCard } from '../github/project-repositories-card'
import { ProjectMemberRow } from './project-member-row'

interface OverviewTabProps {
  project: Project
  deliverables: DeliverableInfo[]
  members: ProjectMemberInfo[]
  userRole: string | undefined
  canManageMembers: boolean
  confirmDelete: boolean
  isDeleting: boolean
  onEdit: () => void
  onDeleteRequest: () => void
  onDeleteCancel: () => void
  onDeleteConfirm: () => void
  onAddMember: () => void
}

function countDueSoon(deliverables: DeliverableInfo[]): number {
  const now = Date.now()
  const threshold = 48 * 60 * 60 * 1000
  return deliverables.filter((d) => {
    if (!d.realDeadline || d.status === 'COMPLETED') return false
    const diff = new Date(d.realDeadline).getTime() - now
    return diff >= 0 && diff <= threshold
  }).length
}

export function OverviewTab({
  project,
  deliverables,
  members,
  userRole,
  canManageMembers,
  confirmDelete,
  isDeleting,
  onEdit,
  onDeleteRequest,
  onDeleteCancel,
  onDeleteConfirm,
  onAddMember,
}: OverviewTabProps) {
  const dueSoonCount = countDueSoon(deliverables)
  const status = statusColors[project.status] || statusColors.PENDING
  const completedDeliverables = deliverables.filter((d) => d.status === 'COMPLETED').length
  const totalBudgetHours = deliverables.reduce((sum, d) => sum + Number(d.budgetHours || 0), 0)

  const stats: { label: string; value: ReactNode }[] = [
    { label: 'Deliverables', value: `${completedDeliverables}/${deliverables.length}` },
    { label: 'Due Soon', value: dueSoonCount },
    { label: 'Team Size', value: members.length },
  ]

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <div className="lg:col-span-2 space-y-6">
        <div className="bg-white border border-border rounded-xl p-5">
          <div className="flex items-start justify-between">
            <div className="flex items-start gap-4">
              <ProjectPhotoButton project={project} canChange={!!project.canChangePhoto}>
                <PhotoTile
                  src={project.avatarUrl}
                  alt={project.name}
                  className={`w-12 h-12 rounded-xl flex items-center justify-center text-lg shrink-0 ${getAvatarColor(project.name)}`}
                  style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}
                >
                  {getInitials(project.name)}
                </PhotoTile>
              </ProjectPhotoButton>
              <div>
                <div className="flex items-center gap-2.5 mb-0.5">
                  <h2
                    className="text-xl leading-tight"
                    style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}
                  >
                    {project.name}
                  </h2>
                  <span
                    className={`text-[11px] px-2 py-0.5 rounded-full font-medium ${status.bg} ${status.text}`}
                  >
                    {status.label}
                  </span>
                </div>
                {project.account &&
                  (userRole === 'BUILDER' ? (
                    <span className="text-muted text-sm">{project.account.name}</span>
                  ) : (
                    <Link
                      to={`/accounts/${project.accountId}`}
                      className="text-muted text-sm hover:text-ink transition-colors"
                    >
                      {project.account.name}
                    </Link>
                  ))}
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {(userRole === 'OWNER' || isBdEquivalent(userRole)) && (
                <button
                  data-manage="projects"
                  onClick={onEdit}
                  className="p-2 border border-border rounded-lg text-muted hover:bg-warm hover:text-ink transition-colors"
                  title="Edit project"
                >
                  <svg
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                    <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                  </svg>
                </button>
              )}
              {userRole === 'OWNER' &&
                (confirmDelete ? (
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={onDeleteConfirm}
                      disabled={isDeleting}
                      className="text-xs px-3 py-2 bg-tag-red text-tag-red-text font-medium rounded-lg hover:opacity-90 transition-colors disabled:opacity-50"
                    >
                      {isDeleting ? 'Deleting...' : 'Confirm'}
                    </button>
                    <button
                      onClick={onDeleteCancel}
                      className="text-xs px-3 py-2 text-muted hover:text-ink rounded-lg hover:bg-warm transition-colors"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    data-manage="projects"
                    onClick={onDeleteRequest}
                    className="p-2 border border-border rounded-lg text-muted hover:bg-tag-red hover:text-tag-red-text hover:border-tag-red transition-colors"
                    title="Delete project"
                  >
                    <svg
                      width="14"
                      height="14"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <polyline points="3 6 5 6 21 6" />
                      <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                    </svg>
                  </button>
                ))}
            </div>
          </div>

          {project.description && (
            <p className="text-sm text-muted leading-relaxed whitespace-pre-wrap mt-4 pt-4 border-t border-border">
              {project.description}
            </p>
          )}
        </div>

        <div className="grid grid-cols-3 gap-4">
          {stats.map((stat) => (
            <div
              key={stat.label}
              className="bg-white border border-border rounded-xl p-4 text-center"
            >
              <p
                className="text-xl md:text-2xl"
                style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}
              >
                {stat.value}
              </p>
              <p className="text-xs text-muted mt-0.5 uppercase tracking-wider">{stat.label}</p>
            </div>
          ))}
        </div>

        {userRole !== 'CLIENT' && (
          <HoursBurnCard tracked={project.totalTrackedHours ?? 0} budget={totalBudgetHours} />
        )}

        <ProjectRepositoriesCard projectId={project.id} userRole={userRole} />

        <div className="bg-white border border-border rounded-xl">
          <div className="flex items-center justify-between px-5 py-4 border-b border-border">
            <h3 className="text-xl" style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}>
              Team Members
            </h3>
            {canManageMembers && (
              <button
                data-manage="projects"
                onClick={onAddMember}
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
                Add Member
              </button>
            )}
          </div>
          {members.length === 0 ? (
            <div className="px-5 py-8 text-center">
              <p className="text-muted text-sm">No team members yet</p>
            </div>
          ) : (
            <div className="divide-y divide-border">
              {members.map((member) => (
                <ProjectMemberRow
                  key={member.id}
                  projectId={project.id}
                  member={member}
                  canManage={canManageMembers}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      <ProjectSidebar projectId={project.id} />
    </div>
  )
}
