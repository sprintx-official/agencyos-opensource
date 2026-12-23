import type { Prisma } from '@prisma/client'
import type { DeliverableFilterCondition } from '@agencyos/validation'
import { prisma } from '../../shared/lib/prisma'
import { USER_PUBLIC_SELECT } from '../../shared/lib/prisma-selects'
import { projectRoleWhereClause } from '../projects/projects.service'
import { conditionsToWhere } from './deliverables-list.filters'
import { FINANCIAL_FIELDS, ROLES_WITH_FINANCIALS } from './deliverable-financials'
import { attachTrackedTaskHours } from './deliverable-task-hours'

const SORT_MAP: Record<
  string,
  (order: 'asc' | 'desc') => Prisma.DeliverableOrderByWithRelationInput
> = {
  name: (o) => ({ name: o }),
  status: (o) => ({ status: o }),
  internalDeadline: (o) => ({ internalDeadline: o }),
  realDeadline: (o) => ({ realDeadline: o }),
  startDate: (o) => ({ startDate: o }),
  endDate: (o) => ({ endDate: o }),
  budget: (o) => ({ budget: o }),
  orderAcceptedOn: (o) => ({ orderAcceptedOn: o }),
  actualDeliveredOn: (o) => ({ actualDeliveredOn: o }),
  createdAt: (o) => ({ createdAt: o }),
  project: (o) => ({ project: { name: o } }),
  assignee: (o) => ({ assignedTo: { firstName: o } }),
}

interface ListAllDeliverablesParams {
  userId: string
  role: string
  search?: string
  conditions?: DeliverableFilterCondition[]
  page: number
  limit: number
  sort?: string
  order?: 'asc' | 'desc'
}

type FlatDeliverable = {
  id: string
  name: string
  trackedTaskHours: number
  project: { id: string; name: string } | null
  account: { id: string; name: string } | null
  [key: string]: unknown
}

type DeliverableRow = Record<string, unknown> & {
  project?: { id: string; name: string; account?: { id: string; name: string } | null } | null
}

function flatten(row: DeliverableRow): FlatDeliverable {
  const { project, ...rest } = row
  return {
    ...rest,
    project: project ? { id: project.id, name: project.name } : null,
    account: project?.account ? { id: project.account.id, name: project.account.name } : null,
  } as FlatDeliverable
}

export async function listAllDeliverables(params: ListAllDeliverablesParams) {
  const { userId, role, search, conditions = [], page, limit } = params
  const includeFinancials = ROLES_WITH_FINANCIALS.has(role)
  const sortAllowed =
    params.sort &&
    SORT_MAP[params.sort] &&
    (includeFinancials || !FINANCIAL_FIELDS.includes(params.sort))
  const sort = sortAllowed ? params.sort! : 'createdAt'
  const order: 'asc' | 'desc' = params.order === 'asc' ? 'asc' : 'desc'
  const skip = (page - 1) * limit

  const and: Prisma.DeliverableWhereInput[] = [
    ...conditionsToWhere(conditions, { currentUserId: userId, includeFinancials }),
  ]
  if (search) {
    and.push({
      OR: [
        { name: { contains: search, mode: 'insensitive' } },
        { project: { name: { contains: search, mode: 'insensitive' } } },
      ],
    })
  }

  const projectScope = projectRoleWhereClause(userId, role)
  const where: Prisma.DeliverableWhereInput = {
    deletedAt: null,
    project: { deletedAt: null, ...(Object.keys(projectScope).length ? projectScope : {}) },
    ...(and.length ? { AND: and } : {}),
  }

  const orderBy = SORT_MAP[sort](order)

  const [rows, total] = await Promise.all([
    prisma.deliverable.findMany({
      where,
      include: {
        project: {
          select: { id: true, name: true, account: { select: { id: true, name: true } } },
        },
        assignedTo: { select: USER_PUBLIC_SELECT },
        salesChannel: { select: { id: true, name: true } },
      },
      orderBy,
      skip,
      take: limit,
    }),
    prisma.deliverable.count({ where }),
  ])

  const enrichedRows = await attachTrackedTaskHours<(typeof rows)[number]>(rows)
  return {
    data: enrichedRows.map(flatten),
    total,
  }
}
