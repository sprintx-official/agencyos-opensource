import { Prisma } from '@prisma/client'
import { prisma } from '../../shared/lib/prisma'
import { USER_SELECT, USER_PUBLIC_SELECT } from '../../shared/lib/prisma-selects'
import { emptyToNull } from '../../shared/lib/utils'
import { notifyDeliverableCompleted } from './deliverable-activity.service'
export {
  createTimeEntry,
  deleteTimeEntry,
  findTimeEntry,
  getProjectAggregates,
  listDeliveryLogs,
  listTimeEntries,
  logDelivery,
  updateTimeEntry,
} from './deliverable-activity.service'

const deliverableInclude = {
  assignedTo: { select: USER_PUBLIC_SELECT },
  salesChannel: { select: { id: true, name: true, platform: true } },
}

type DeliverableActor = { userId: string; role: string }

function sanitizeFinancials(body: Record<string, unknown>): Record<string, unknown> {
  const data = { ...body }

  if (data.budget !== undefined && data.budget !== null && data.budget !== '') {
    const num = Number(String(data.budget).replace(/,/g, ''))
    data.budget = isNaN(num) ? null : num
  } else if (data.budget === '') {
    data.budget = null
  }

  if (data.hourlyRate !== undefined && data.hourlyRate !== null && data.hourlyRate !== '') {
    const num = Number(String(data.hourlyRate).replace(/,/g, ''))
    data.hourlyRate = isNaN(num) ? null : num
  } else if (data.hourlyRate === '') {
    data.hourlyRate = null
  }

  if (data.tip === '' || data.tip === null) {
    data.tip = null
  } else if (data.tip !== undefined) {
    const num = Number(data.tip)
    data.tip = isNaN(num) ? null : num
  }

  return data
}

function sanitizeRating(data: Record<string, unknown>): void {
  if (data.clientRatingUnavailable === true) {
    data.clientRating = null
    return
  }
  if (data.clientRating === '') {
    data.clientRating = null
    if (data.clientRatingUnavailable === undefined) data.clientRatingUnavailable = false
    return
  }
  if (data.clientRating !== undefined && data.clientRating !== null) {
    data.clientRating = Number(data.clientRating)
    if (data.clientRatingUnavailable === undefined) data.clientRatingUnavailable = false
  }
}

function sanitizeDates(data: Record<string, unknown>, keys: string[]): void {
  for (const key of keys) {
    if (data[key] === '' || data[key] === null) {
      data[key] = null
    } else if (data[key] !== undefined) {
      const d = new Date(data[key] as string)
      if (isNaN(d.getTime())) {
        throw new Error(`Invalid date value for ${key}`)
      }
      data[key] = d
    }
  }
}

const DATE_FIELDS = [
  'startDate',
  'endDate',
  'bookingMonth',
  'orderAcceptedOn',
  'realDeadline',
  'internalDeadline',
  'actualDeliveredOn',
]

const NULLABLE_STRING_FIELDS = ['description', 'assignedToId', 'salesChannelId', 'platformOrderId']

function prepareDeliverableData(body: Record<string, unknown>) {
  const cleaned = emptyToNull(body, NULLABLE_STRING_FIELDS)
  const data = sanitizeFinancials(cleaned)
  sanitizeRating(data)
  sanitizeDates(data, DATE_FIELDS)
  return data
}

export async function listDeliverables(projectId: string) {
  return prisma.deliverable.findMany({
    where: { projectId, deletedAt: null },
    include: deliverableInclude,
    orderBy: { order: 'asc' },
  })
}

interface ListDeliverablesPageFilters {
  page: number
  limit: number
  sortBy?: 'updatedAt'
  sortOrder?: 'asc' | 'desc'
}

export async function listDeliverablesPage(
  projectId: string,
  filters: ListDeliverablesPageFilters,
) {
  const where: Prisma.DeliverableWhereInput = { projectId, deletedAt: null }
  const skip = (filters.page - 1) * filters.limit
  const orderBy: Prisma.DeliverableOrderByWithRelationInput[] =
    filters.sortBy === 'updatedAt'
      ? [
          { updatedAt: filters.sortOrder === 'asc' ? 'asc' : 'desc' },
          { createdAt: 'desc' },
          { id: 'asc' },
        ]
      : [{ order: 'asc' }, { id: 'asc' }]
  const [deliverables, total] = await Promise.all([
    prisma.deliverable.findMany({
      where,
      include: deliverableInclude,
      orderBy,
      skip,
      take: filters.limit,
    }),
    prisma.deliverable.count({ where }),
  ])

  return {
    deliverables,
    pagination: {
      page: filters.page,
      limit: filters.limit,
      total,
      totalPages: Math.ceil(total / filters.limit),
    },
  }
}

export async function createDeliverable(projectId: string, body: Record<string, unknown>) {
  const data = prepareDeliverableData(body)

  return prisma.deliverable.create({
    data: { ...(data as Prisma.DeliverableUncheckedCreateInput), projectId },
    include: deliverableInclude,
  })
}

export async function findDeliverable(deliverableId: string, projectId: string) {
  return prisma.deliverable.findFirst({
    where: { id: deliverableId, projectId, deletedAt: null },
  })
}

export async function updateDeliverable(
  deliverableId: string,
  body: Record<string, unknown>,
  existingStatus: string,
  actor?: DeliverableActor,
) {
  const data = prepareDeliverableData(body)

  const transitioningToCompleted = data.status === 'COMPLETED' && existingStatus !== 'COMPLETED'

  if (transitioningToCompleted) {
    data.completedAt = new Date()
  } else if (data.status && data.status !== 'COMPLETED' && existingStatus === 'COMPLETED') {
    data.completedAt = null
  }

  const deliverable = await prisma.deliverable.update({
    where: { id: deliverableId },
    data: data as Prisma.DeliverableUncheckedUpdateInput,
    include: deliverableInclude,
  })

  if (transitioningToCompleted) await notifyDeliverableCompleted(deliverable, actor?.userId)

  return deliverable
}

export async function deleteDeliverable(deliverableId: string) {
  await prisma.$transaction([
    prisma.deliveryLog.deleteMany({ where: { deliverableId } }),
    prisma.timeEntry.deleteMany({ where: { deliverableId } }),
    prisma.deliverable.delete({ where: { id: deliverableId } }),
  ])
}

export async function getDeliverableById(deliverableId: string, projectId: string) {
  return prisma.deliverable.findFirst({
    where: { id: deliverableId, projectId, deletedAt: null },
    include: {
      assignedTo: { select: USER_SELECT },
      salesChannel: { select: { id: true, name: true, platform: true } },
      deliveryLogs: {
        include: {
          deliveredBy: { select: USER_PUBLIC_SELECT },
        },
        orderBy: { deliveredAt: 'desc' },
      },
      timeEntries: {
        include: {
          user: { select: USER_PUBLIC_SELECT },
        },
        orderBy: { date: 'desc' },
      },
    },
  })
}
