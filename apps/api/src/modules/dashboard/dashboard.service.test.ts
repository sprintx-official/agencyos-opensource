import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { prisma } from '../../shared/lib/prisma'
import { getOverviewStats } from './dashboard.service'

let creatorId = ''
let builderId = ''
let otherBuilderId = ''
let accountId = ''
let projectId = ''
const opportunityIds: string[] = []
let unfinishedDeliverableNames: string[] = []
let terminalDeliverableNames: string[] = []

const now = new Date()

beforeAll(async () => {
  const ts = Date.now()

  const creator = await prisma.user.create({
    data: {
      email: `dashboard-bonus-creator-${ts}@test.local`,
      firstName: 'Dashboard',
      lastName: 'Creator',
      role: 'BD',
      passwordHash: 'x',
    },
  })
  const builder = await prisma.user.create({
    data: {
      email: `dashboard-bonus-builder-${ts}@test.local`,
      firstName: 'Dashboard',
      lastName: 'Builder',
      role: 'BUILDER',
      passwordHash: 'x',
    },
  })
  const otherBuilder = await prisma.user.create({
    data: {
      email: `dashboard-bonus-other-${ts}@test.local`,
      firstName: 'Dashboard',
      lastName: 'Other',
      role: 'BUILDER',
      passwordHash: 'x',
    },
  })

  creatorId = creator.id
  builderId = builder.id
  otherBuilderId = otherBuilder.id

  const account = await prisma.account.create({
    data: { name: `Dashboard Bonus Account ${ts}`, createdById: creatorId },
  })
  accountId = account.id

  const project = await prisma.project.create({
    data: { name: `Dashboard Bonus Project ${ts}`, accountId, createdById: creatorId },
  })
  projectId = project.id

  const deliverablePrefix = `Dashboard Unfinished ${ts}`
  unfinishedDeliverableNames = [
    `${deliverablePrefix} overdue`,
    `${deliverablePrefix} future`,
    `${deliverablePrefix} on hold`,
    `${deliverablePrefix} undated`,
  ]
  terminalDeliverableNames = [`${deliverablePrefix} completed`, `${deliverablePrefix} cancelled`]
  await prisma.deliverable.createMany({
    data: [
      {
        projectId,
        name: unfinishedDeliverableNames[0],
        status: 'IN_PROGRESS',
        realDeadline: new Date(now.getTime() - 2 * 86_400_000),
        internalDeadline: new Date(now.getTime() + 4 * 86_400_000),
      },
      {
        projectId,
        name: unfinishedDeliverableNames[1],
        status: 'PENDING',
        realDeadline: new Date(now.getTime() + 2 * 86_400_000),
        internalDeadline: new Date(now.getTime() + 2 * 86_400_000),
      },
      {
        projectId,
        name: unfinishedDeliverableNames[2],
        status: 'ON_HOLD',
        realDeadline: new Date(now.getTime() + 4 * 86_400_000),
        internalDeadline: new Date(now.getTime() - 2 * 86_400_000),
      },
      {
        projectId,
        name: unfinishedDeliverableNames[3],
        status: 'IN_REVIEW',
      },
      {
        projectId,
        name: terminalDeliverableNames[0],
        status: 'COMPLETED',
      },
      {
        projectId,
        name: terminalDeliverableNames[1],
        status: 'CANCELLED',
      },
    ],
  })

  const opportunities = await Promise.all([
    prisma.opportunity.create({
      data: {
        title: 'Enterprise redesign',
        description: 'Dashboard Fiverr lead fixture',
        platform: 'FIVERR',
        status: 'PURSUING',
        budget: 4200,
        assignedToId: creatorId,
      },
    }),
    prisma.opportunity.create({
      data: {
        title: 'Marketplace build',
        description: 'Dashboard Fiverr lead fixture',
        type: 'INBOUND_INQUIRY',
        platform: 'FIVERR',
        status: 'IN_PROGRESS',
        budget: 1800,
        assignedToId: creatorId,
      },
    }),
    prisma.opportunity.create({
      data: {
        title: 'Landing page',
        description: 'Dashboard Fiverr lead fixture',
        type: 'INBOUND_INQUIRY',
        platform: 'FIVERR',
        status: 'NEW',
        budget: 650,
        assignedToId: creatorId,
      },
    }),
    prisma.opportunity.create({
      data: {
        title: 'Budget pending',
        description: 'Dashboard Fiverr lead fixture',
        type: 'INBOUND_INQUIRY',
        platform: 'FIVERR',
        status: 'NEW',
        assignedToId: creatorId,
      },
    }),
    prisma.opportunity.create({
      data: {
        title: 'Other BD lead',
        description: 'Dashboard Fiverr lead fixture',
        type: 'INBOUND_INQUIRY',
        platform: 'FIVERR',
        status: 'NEW',
        budget: 9000,
        assignedToId: otherBuilderId,
      },
    }),
    prisma.opportunity.create({
      data: {
        title: 'Upwork lead',
        description: 'Dashboard Fiverr lead fixture',
        type: 'INBOUND_INQUIRY',
        platform: 'UPWORK',
        status: 'NEW',
        budget: 8000,
        assignedToId: creatorId,
      },
    }),
    prisma.opportunity.create({
      data: {
        title: 'Won Fiverr lead',
        description: 'Dashboard Fiverr lead fixture',
        type: 'INBOUND_INQUIRY',
        platform: 'FIVERR',
        status: 'WON',
        budget: 7000,
        assignedToId: creatorId,
      },
    }),
    prisma.opportunity.create({
      data: {
        title: 'Deleted Fiverr lead',
        description: 'Dashboard Fiverr lead fixture',
        type: 'INBOUND_INQUIRY',
        platform: 'FIVERR',
        status: 'NEW',
        budget: 6000,
        assignedToId: creatorId,
        deletedAt: now,
      },
    }),
  ])
  opportunityIds.push(...opportunities.map((opportunity) => opportunity.id))
})

afterAll(async () => {
  if (opportunityIds.length) {
    await prisma.opportunity.deleteMany({ where: { id: { in: opportunityIds } } })
  }
  if (projectId) await prisma.deliverable.deleteMany({ where: { projectId } })
  if (projectId) await prisma.project.deleteMany({ where: { id: projectId } })
  if (accountId) await prisma.account.deleteMany({ where: { id: accountId } })
  const userIds = [creatorId, builderId, otherBuilderId].filter(Boolean)
  if (userIds.length) await prisma.user.deleteMany({ where: { id: { in: userIds } } })
  await prisma.$disconnect()
})

describe('getOverviewStats', () => {
  it('returns every unfinished deliverable to owners ordered by internal deadline', async () => {
    const stats = await getOverviewStats({ userId: creatorId, role: 'OWNER' })
    const matchingItems = stats.unfinishedDeliverables.filter((item) =>
      unfinishedDeliverableNames.includes(item.name),
    )

    expect(matchingItems.map((item) => item.name)).toEqual([
      unfinishedDeliverableNames[2],
      unfinishedDeliverableNames[1],
      unfinishedDeliverableNames[0],
      unfinishedDeliverableNames[3],
    ])
    expect(matchingItems.map((item) => item.status)).toEqual([
      'ON_HOLD',
      'PENDING',
      'IN_PROGRESS',
      'IN_REVIEW',
    ])
    expect(matchingItems.at(-1)?.internalDeadline).toBeNull()
    expect(
      stats.unfinishedDeliverables.some((item) => terminalDeliverableNames.includes(item.name)),
    ).toBe(false)
  })

  it('returns the logged-in BD active Fiverr leads by highest budget', async () => {
    const stats = await getOverviewStats({ userId: creatorId, role: 'BD' })

    expect(
      stats.fiverrLeads.map((lead) => ({
        title: lead.title,
        budget: lead.budget?.toString() ?? null,
        status: lead.status,
      })),
    ).toEqual([
      { title: 'Enterprise redesign', budget: '4200', status: 'PURSUING' },
      { title: 'Marketplace build', budget: '1800', status: 'IN_PROGRESS' },
      { title: 'Landing page', budget: '650', status: 'NEW' },
      { title: 'Budget pending', budget: null, status: 'NEW' },
    ])
  })

  it('does not return Fiverr leads on a builder dashboard', async () => {
    const stats = await getOverviewStats({ userId: builderId, role: 'BUILDER' })

    expect(stats.fiverrLeads).toEqual([])
  })
})
