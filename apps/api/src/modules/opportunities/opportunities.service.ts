import { Prisma, type Platform } from '@prisma/client'
import {
  getDefaultOpportunityStatus,
  isStatusAllowedForType,
  type LostReason,
  type OpportunityStatus,
  type OpportunityType,
} from '@agencyos/types'
import { prisma } from '../../shared/lib/prisma'
import { touchAccountActivity } from '../accounts/account-activity.service'
import { emptyToNull } from '../../shared/lib/utils'
import type { z } from 'zod'
import type { createOpportunitySchema, updateOpportunitySchema } from '@agencyos/validation'

type CreateOpportunityInput = z.infer<typeof createOpportunitySchema>
type UpdateOpportunityInput = z.infer<typeof updateOpportunitySchema>

export const opportunityInclude = {
  account: { select: { id: true, name: true } },
  accountContact: { select: { id: true, name: true } },
  conversation: { select: { id: true, title: true } },
  assignedTo: { select: { id: true, firstName: true, lastName: true, avatarUrl: true } },
  salesChannel: {
    select: { id: true, name: true, platform: true, type: true, status: true },
  },
}

async function assertSalesChannelExists(salesChannelId: string) {
  const found = await prisma.salesChannel.findFirst({
    where: { id: salesChannelId, deletedAt: null },
    select: { id: true },
  })
  if (!found) throw new Error('SALES_CHANNEL_NOT_FOUND')
}

const OPTIONAL_STRING_FIELDS = [
  'sourceUrl',
  'budgetType',
  'budgetRaw',
  'duration',
  'category',
  'subcategory',
  'additionalInfo',
]

const SORTABLE_FIELDS = new Set([
  'createdAt',
  'updatedAt',
  'postedAt',
  'title',
  'status',
  'type',
  'platform',
  'budget',
  'subcategory',
])

export async function listOpportunities(params: {
  userId: string
  role: string
  page: number
  limit: number
  status?: string[]
  type?: string[]
  platform?: string[]
  accountContactId?: string
  search?: string
  subcategory?: string[]
  assignee?: string[]
  minBudget?: number
  maxBudget?: number
  from?: string
  to?: string
  sort?: string
  order?: string
}) {
  const {
    userId,
    role,
    page,
    limit,
    status,
    type,
    platform,
    accountContactId,
    search,
    subcategory,
    assignee,
    minBudget,
    maxBudget,
    from,
    to,
    sort,
    order,
  } = params

  if (role === 'BUILDER') throw new Error('FORBIDDEN')

  const skip = (page - 1) * limit
  const conditions: Prisma.OpportunityWhereInput[] = [{ deletedAt: null }]

  if (status && status.length > 0)
    conditions.push({ status: { in: status as OpportunityStatus[] } })
  if (type && type.length > 0) conditions.push({ type: { in: type as OpportunityType[] } })
  if (platform && platform.length > 0) conditions.push({ platform: { in: platform as Platform[] } })
  if (accountContactId) conditions.push({ accountContactId })
  if (subcategory && subcategory.length > 0) {
    conditions.push({ subcategory: { in: subcategory } })
  }
  if (assignee && assignee.length > 0) {
    const orClauses = assignee.map((value) => {
      if (value === 'mine') return { assignedToId: userId }
      if (value === 'unassigned') return { assignedToId: null }
      return { assignedToId: value }
    })
    conditions.push({ OR: orClauses })
  }
  if (search) {
    conditions.push({
      OR: [
        { title: { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } },
      ],
    })
  }
  if (minBudget !== undefined) conditions.push({ budget: { gte: minBudget } })
  if (maxBudget !== undefined) conditions.push({ budget: { lte: maxBudget } })
  const createdAtRange = createdAtRangeFromParams(from, to)
  if (createdAtRange) conditions.push({ createdAt: createdAtRange })

  const where: Prisma.OpportunityWhereInput = { AND: conditions }
  const sortField = sort && SORTABLE_FIELDS.has(sort) ? sort : 'createdAt'
  const sortOrder = order === 'asc' ? 'asc' : 'desc'

  const [data, total] = await Promise.all([
    prisma.opportunity.findMany({
      where,
      include: opportunityInclude,
      orderBy: { [sortField]: sortOrder },
      skip,
      take: limit,
    }),
    prisma.opportunity.count({ where }),
  ])

  return {
    data,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  }
}

export async function getOpportunity(id: string, userId: string, role: string) {
  const where =
    role === 'BUILDER' ? { id, deletedAt: null, assignedToId: userId } : { id, deletedAt: null }

  return prisma.opportunity.findFirst({
    where,
    include: opportunityInclude,
  })
}

export async function createOpportunity(body: CreateOpportunityInput) {
  const cleaned = emptyToNull(body, OPTIONAL_STRING_FIELDS)
  const type = (cleaned.type || 'JOB') as OpportunityType
  const status = (cleaned.status || getDefaultOpportunityStatus(type)) as OpportunityStatus

  if (cleaned.salesChannelId) await assertSalesChannelExists(cleaned.salesChannelId)

  const opportunity = await prisma.opportunity.create({
    data: {
      ...cleaned,
      accountId: cleaned.accountId ?? null,
      type,
      status,
      postedAt: cleaned.postedAt ? new Date(cleaned.postedAt) : undefined,
      techStack: cleaned.techStack || [],
      references: cleaned.references || [],
    },
    include: opportunityInclude,
  })
  await touchAccountActivity(opportunity.accountId)
  return opportunity
}

export async function updateOpportunity(id: string, body: UpdateOpportunityInput) {
  const existing = await prisma.opportunity.findFirst({
    where: { id, deletedAt: null },
    include: { salesChannel: { select: { id: true, name: true } } },
  })
  if (!existing) return null

  const cleaned = emptyToNull(body, OPTIONAL_STRING_FIELDS)
  const data: Record<string, unknown> = {}

  for (const [key, value] of Object.entries(cleaned)) {
    if (value !== undefined) data[key] = value
  }

  if (data.postedAt) data.postedAt = new Date(data.postedAt as string)

  if (data.salesChannelId) await assertSalesChannelExists(data.salesChannelId as string)

  let coercedStatus: { from: OpportunityStatus; to: OpportunityStatus } | null = null
  if (data.type) {
    const newType = data.type as OpportunityType
    const currentStatus = existing.status as OpportunityStatus
    if (!isStatusAllowedForType(currentStatus, newType)) {
      const nextStatus = getDefaultOpportunityStatus(newType)
      data.status = nextStatus
      coercedStatus = { from: currentStatus, to: nextStatus }
    }
  }

  const opportunity = await prisma.opportunity.update({
    where: { id },
    data,
    include: opportunityInclude,
  })

  await touchAccountActivity(opportunity.accountId)

  const salesChannelChanged =
    'salesChannelId' in data && (existing.salesChannelId ?? null) !== (data.salesChannelId ?? null)

  return {
    opportunity,
    coercedStatus,
    salesChannelChange: salesChannelChanged
      ? {
          previousId: existing.salesChannelId ?? null,
          previousName: existing.salesChannel?.name ?? null,
          newId: opportunity.salesChannelId ?? null,
          newName: opportunity.salesChannel?.name ?? null,
        }
      : null,
  }
}

export async function changeOpportunityStatus(
  id: string,
  status: OpportunityStatus,
  lost?: { lostReason?: LostReason | null; lostNote?: string | null },
  actorUserId?: string,
) {
  const existing = await prisma.opportunity.findFirst({ where: { id, deletedAt: null } })
  if (!existing) return null

  if (!isStatusAllowedForType(status, existing.type)) {
    throw new Error('STATUS_NOT_ALLOWED_FOR_TYPE')
  }

  const data: Prisma.OpportunityUpdateInput = { status }
  if (status === 'LOST' || status === 'SKIPPED') {
    if (lost?.lostReason !== undefined) data.lostReason = lost.lostReason
    if (lost?.lostNote !== undefined) data.lostNote = lost.lostNote
    if (status === 'SKIPPED' && actorUserId) {
      data.assignedTo = { connect: { id: actorUserId } }
    }
  } else {
    data.lostReason = null
    data.lostNote = null
  }

  const opportunity = await prisma.opportunity.update({
    where: { id },
    data,
    include: opportunityInclude,
  })

  await touchAccountActivity(opportunity.accountId)

  return {
    opportunity,
    previousStatus: existing.status,
    previousLostReason: existing.lostReason,
    previousLostNote: existing.lostNote,
  }
}

function createdAtRangeFromParams(
  from: string | undefined,
  to: string | undefined,
): { gte?: Date; lte?: Date } | null {
  const range: { gte?: Date; lte?: Date } = {}
  if (from) {
    const start = new Date(from)
    if (!Number.isNaN(start.getTime())) {
      start.setUTCHours(0, 0, 0, 0)
      range.gte = start
    }
  }
  if (to) {
    const end = new Date(to)
    if (!Number.isNaN(end.getTime())) {
      end.setUTCHours(23, 59, 59, 999)
      range.lte = end
    }
  }
  return range.gte || range.lte ? range : null
}

export async function linkOpportunityContact(id: string, accountContactId: string | null) {
  const existing = await prisma.opportunity.findFirst({ where: { id, deletedAt: null } })
  if (!existing) return null

  if (accountContactId) {
    const contact = await prisma.accountContact.findFirst({
      where: { id: accountContactId, deletedAt: null },
    })
    if (!contact) throw new Error('CONTACT_NOT_FOUND')
  }

  const opportunity = await prisma.opportunity.update({
    where: { id },
    data: { accountContactId },
    include: opportunityInclude,
  })

  return opportunity
}

export async function deleteOpportunity(id: string) {
  const existing = await prisma.opportunity.findFirst({ where: { id, deletedAt: null } })
  if (!existing) return null

  await prisma.opportunity.update({
    where: { id },
    data: { deletedAt: new Date() },
  })

  return true
}

export async function getSubcategoryGroups() {
  const rows = await prisma.opportunity.findMany({
    where: { deletedAt: null, subcategory: { not: null } },
    distinct: ['category', 'subcategory'],
    select: { category: true, subcategory: true },
    orderBy: [{ category: 'asc' }, { subcategory: 'asc' }],
  })

  const groups = new Map<string, Set<string>>()
  for (const row of rows) {
    const category = row.category?.trim() || 'Uncategorized'
    const subcategory = row.subcategory?.trim()
    if (!subcategory) continue
    if (!groups.has(category)) groups.set(category, new Set())
    groups.get(category)!.add(subcategory)
  }

  return Array.from(groups.entries()).map(([category, subs]) => ({
    category,
    subcategories: Array.from(subs).sort((a, b) => a.localeCompare(b)),
  }))
}
