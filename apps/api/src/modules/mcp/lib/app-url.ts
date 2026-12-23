export type AgencyOsEntityTarget =
  | {
      type:
        | 'account'
        | 'project'
        | 'conversation'
        | 'file'
        | 'task'
        | 'blocker'
        | 'doc'
        | 'portfolio'
      id: string
    }
  | { type: 'deliverable'; id: string; projectId: string }

function agencyOsAppUrl(path: string): string {
  const base = (process.env.FRONTEND_URL ?? 'http://localhost:5173').replace(/\/+$/, '')
  return `${base}${path.startsWith('/') ? path : `/${path}`}`
}

export function agencyOsEntityUrl(target: AgencyOsEntityTarget): string {
  switch (target.type) {
    case 'account':
      return agencyOsAppUrl(`/accounts/${target.id}`)
    case 'project':
      return agencyOsAppUrl(`/projects/${target.id}`)
    case 'deliverable':
      return agencyOsAppUrl(`/projects/${target.projectId}/deliverables/${target.id}`)
    case 'conversation':
      return agencyOsAppUrl(`/conversations/${target.id}`)
    case 'file':
      return agencyOsAppUrl(`/files?fileId=${target.id}`)
    case 'task':
      return agencyOsAppUrl(`/tasks/${target.id}`)
    case 'blocker':
      return agencyOsAppUrl(`/blockers/${target.id}`)
    case 'doc':
      return agencyOsAppUrl(`/docs/${target.id}`)
    case 'portfolio':
      return agencyOsAppUrl(`/portfolio/${target.id}`)
  }
}
