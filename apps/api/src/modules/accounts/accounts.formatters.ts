import type { Prisma } from '@prisma/client'

interface DeliverableRevenueRow {
  billingType: string | null
  budget: unknown
}
interface ProjectRevenueRow {
  deliverables: DeliverableRevenueRow[] | null
}

// HOURLY revenue needs time-entry aggregation, too expensive for list views
export function computeFixedRevenue(projects: ProjectRevenueRow[]): number {
  return projects.reduce((sum, p) => {
    const deliverables = p.deliverables || []
    return (
      sum +
      deliverables.reduce((ds, d) => {
        if (d.billingType === 'FIXED') return ds + Number(d.budget || 0)
        return ds
      }, 0)
    )
  }, 0)
}

export const ACCOUNT_PROJECTS_INCLUDE = {
  where: { deletedAt: null },
  select: {
    id: true,
    status: true,
    deliverables: {
      where: { deletedAt: null },
      select: { budget: true, billingType: true },
    },
  },
} satisfies Prisma.AccountInclude['projects']

export const ACCOUNT_ASSIGNMENTS_INCLUDE = {
  include: {
    user: {
      select: {
        id: true,
        firstName: true,
        lastName: true,
        avatarUrl: true,
        email: true,
        role: true,
      },
    },
  },
} satisfies Prisma.AccountInclude['assignments']

const ACTIVE_PROJECT_STATUSES = new Set(['IN_PROGRESS', 'PENDING', 'REVIEW'])

type TagRow = { tag: { id: string; name: string; color: string | null } }
type AssignmentRow = { id: string; assignedAt: Date; user: unknown }
type ProjectRow = ProjectRevenueRow & { status: string }

export function countActiveProjects(projects: { status: string }[]) {
  return projects.filter((p) => ACTIVE_PROJECT_STATUSES.has(p.status)).length
}

export function mapAccountTags(tags: TagRow[]) {
  return tags.map((ct) => ({ id: ct.tag.id, name: ct.tag.name, color: ct.tag.color }))
}

export function mapAccountAssignments(assignments: AssignmentRow[] | null | undefined) {
  return (assignments || []).map((a) => ({ id: a.id, assignedAt: a.assignedAt, user: a.user }))
}

type AccountDetailRow = Record<string, unknown> & {
  tags: TagRow[]
  projects: ProjectRow[]
  assignments: AssignmentRow[] | null
  _count: { messages: number }
}

export function formatAccountDetail(account: AccountDetailRow) {
  const { tags, projects, assignments, _count, ...rest } = account
  return {
    ...rest,
    tags: mapAccountTags(tags),
    assignments: mapAccountAssignments(assignments),
    stats: {
      totalRevenue: computeFixedRevenue(projects),
      activeProjects: countActiveProjects(projects),
      totalMessages: _count.messages,
    },
  }
}
