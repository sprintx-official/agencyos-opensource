import { Link, useLocation } from 'react-router'
import { isBdEquivalent } from '@agencyos/types'
import { useAuthStore } from '@/shared/lib/auth'

// `Projects | Deliverables` toggle shown on the Projects pages. The Deliverables
// view is OWNER/BD only, so the segment is hidden for other roles.
export function ProjectsViewToggle() {
  const role = useAuthStore((s) => s.user?.role)
  const { pathname } = useLocation()
  const canSeeDeliverables = role === 'OWNER' || isBdEquivalent(role)
  if (!canSeeDeliverables) return null

  const onDeliverables = pathname.startsWith('/projects/deliverables')

  const base = 'px-3 py-1.5 rounded-lg text-sm font-medium transition-colors'
  const active = 'bg-ink text-surface'
  const idle = 'text-muted hover:bg-warm'

  return (
    <div className="inline-flex items-center gap-1 rounded-lg border border-border p-0.5">
      <Link to="/projects" className={`${base} ${onDeliverables ? idle : active}`}>
        Projects
      </Link>
      <Link to="/projects/deliverables" className={`${base} ${onDeliverables ? active : idle}`}>
        Deliverables
      </Link>
    </div>
  )
}
