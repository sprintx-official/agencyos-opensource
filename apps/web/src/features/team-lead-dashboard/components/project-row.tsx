import { Link } from 'react-router'
import { projectStatusBadge } from '@/shared/lib/constants'
import { getAvatarColor, getInitials } from '@/shared/lib/utils'
import type { TeamProjectDTO } from '../types'

export function ProjectRow({ project }: { project: TeamProjectDTO }) {
  const status = projectStatusBadge[project.status] ?? projectStatusBadge.PENDING
  const { total, completed } = project.deliverableProgress
  const pct = total > 0 ? (completed / total) * 100 : 0

  return (
    <Link
      to={`/projects/${project.id}`}
      className="grid grid-cols-[2fr_1fr] md:grid-cols-[2fr_1fr_1.2fr] gap-4 px-5 py-4 border-b border-border items-center no-underline text-ink hover:bg-warm transition-colors last:border-b-0"
    >
      <div className="flex items-center gap-3 min-w-0">
        <div
          className={`w-9 h-9 rounded-xl flex items-center justify-center text-xs font-semibold shrink-0 ${getAvatarColor(project.name)}`}
        >
          {getInitials(project.name)}
        </div>
        <div className="min-w-0">
          <p className="text-sm font-medium truncate" title={project.name}>
            {project.name}
          </p>
          {project.account && <p className="text-xs text-muted truncate">{project.account.name}</p>}
        </div>
      </div>

      <div>
        <span
          className={`text-[11px] px-2.5 py-1 rounded-full font-medium ${status.bg} ${status.text}`}
        >
          {status.label}
        </span>
      </div>

      <div className="hidden md:flex flex-col gap-1.5">
        <p className="text-sm font-medium">{total > 0 ? `${completed} / ${total}` : '—'}</p>
        {total > 0 && (
          <div className="w-full h-1.5 rounded-full bg-border">
            <div
              className="h-1.5 rounded-full bg-tag-green-text transition-all"
              style={{ width: `${pct}%` }}
            />
          </div>
        )}
      </div>
    </Link>
  )
}
