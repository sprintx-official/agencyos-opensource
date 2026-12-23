import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import type { Prisma } from '@prisma/client'
import { prisma } from '../../../shared/lib/prisma'
import { resolveFilters } from '../fiverr-dashboard.helpers'
import { getExecutiveSummary } from './executive-summary.service'
import { requireId, requireIds } from '../../../shared/lib/test-cleanup-guard'

const IN_RANGE = new Date('2030-01-15T12:00:00.000Z')
const OUT_OF_RANGE = new Date('2029-12-15T12:00:00.000Z')
const FILTERS = { from: '2030-01-01', to: '2030-01-31', channelIds: [], includeExcluded: false }

describe('getExecutiveSummary', () => {
  let ownerId: string
  const accountIds: string[] = []
  const projectIds: string[] = []

  async function makeAccount(
    name: string,
    data: Partial<Prisma.AccountUncheckedCreateInput>,
  ): Promise<string> {
    const acc = await prisma.account.create({
      data: {
        name,
        createdById: ownerId,
        direction: 'INBOUND',
        platforms: ['FIVERR'],
        contactedAt: IN_RANGE,
        ...data,
      },
    })
    accountIds.push(acc.id)
    return acc.id
  }

  async function bookOrder(accountId: string, bookingMonth: Date): Promise<void> {
    const project = await prisma.project.create({
      data: { name: 'P', accountId, createdById: ownerId },
    })
    projectIds.push(project.id)
    await prisma.deliverable.create({
      data: { projectId: project.id, name: 'D', status: 'IN_PROGRESS', order: 0, bookingMonth },
    })
  }

  const opportunityIds: string[] = []
  async function addOpportunity(accountId: string, budget: number): Promise<void> {
    const opp = await prisma.opportunity.create({
      data: {
        title: 'Opp',
        description: 'd',
        type: 'INBOUND_INQUIRY',
        platform: 'FIVERR',
        budget,
        accountId,
      } as Prisma.OpportunityUncheckedCreateInput,
    })
    opportunityIds.push(opp.id)
  }

  beforeAll(async () => {
    const owner = await prisma.user.create({
      data: {
        email: `fvr-owner-${Date.now()}@t.local`,
        firstName: 'O',
        lastName: 'W',
        role: 'OWNER',
        passwordHash: 'x',
      },
    })
    ownerId = owner.id

    const converted = await makeAccount('fvr-converted', { status: 'ACTIVE' })
    await bookOrder(converted, IN_RANGE)
    await addOpportunity(converted, 2000)

    const orderedOutOfRange = await makeAccount('fvr-late-order', { status: 'ACTIVE' })
    await bookOrder(orderedOutOfRange, OUT_OF_RANGE)

    const inprogress = await makeAccount('fvr-inprogress', { status: 'CONTACTED' })
    await addOpportunity(inprogress, 1000)

    await makeAccount('fvr-lost', { status: 'LOST' })

    await makeAccount('fvr-out-of-range', { status: 'ACTIVE', contactedAt: OUT_OF_RANGE })
    await makeAccount('fvr-excluded', { status: 'ACTIVE', excludedFromStats: true })
    await makeAccount('fvr-deleted', { status: 'ACTIVE', deletedAt: IN_RANGE })
    const nonFiverr = await makeAccount('non-fiverr', { status: 'ACTIVE', platforms: ['UPWORK'] })
    await addOpportunity(nonFiverr, 9999)
    await makeAccount('outbound', { status: 'ACTIVE', direction: 'OUTBOUND' })
  })

  afterAll(async () => {
    await prisma.opportunity.deleteMany({ where: { id: { in: opportunityIds } } })
    await prisma.deliverable.deleteMany({ where: { projectId: { in: projectIds } } })
    await prisma.project.deleteMany({ where: { id: { in: projectIds } } })
    await prisma.account.deleteMany({ where: { id: { in: accountIds } } })
    await prisma.user.deleteMany({ where: { id: requireId(ownerId) } })
  })

  it('counts only the Fiverr inbound in-range cohort as total leads', async () => {
    const kpis = await getExecutiveSummary(resolveFilters(FILTERS))
    const total = kpis.find((k) => k.key === 'totalLeads')
    expect(total?.value).toBe(4)
  })

  it('converts only accounts whose order bookingMonth is in the same range', async () => {
    const kpis = await getExecutiveSummary(resolveFilters(FILTERS))
    const conversion = kpis.find((k) => k.key === 'conversion')
    expect(conversion?.value).toBe(25)
    expect(conversion?.subtitle).toContain('1 of 4')
  })

  it('reports in-progress and lost cohort counts', async () => {
    const kpis = await getExecutiveSummary(resolveFilters(FILTERS))
    expect(kpis.find((k) => k.key === 'inProgress')?.value).toBe(1)
    expect(kpis.find((k) => k.key === 'lost')?.value).toBe(1)
  })

  it('sums pipeline from cohort opportunity budgets and averages per opportunity', async () => {
    const kpis = await getExecutiveSummary(resolveFilters(FILTERS))
    const pipeline = kpis.find((k) => k.key === 'pipelineValue')
    const avg = kpis.find((k) => k.key === 'avgDealSize')
    expect(pipeline?.value).toBe(3000)
    expect(pipeline?.subtitle).toContain('2 opportunities')
    expect(avg?.value).toBe(1500)
  })

  it('returns all six tiles', async () => {
    const kpis = await getExecutiveSummary(resolveFilters(FILTERS))
    expect(kpis.map((k) => k.key)).toEqual([
      'totalLeads',
      'conversion',
      'inProgress',
      'lost',
      'pipelineValue',
      'avgDealSize',
    ])
  })
})

describe('getExecutiveSummary BD scoping', () => {
  let bdId: string
  let otherUserId: string
  const accountIds: string[] = []

  async function makeFiverrLead(name: string, createdById: string): Promise<string> {
    const acc = await prisma.account.create({
      data: {
        name,
        createdById,
        direction: 'INBOUND',
        platforms: ['FIVERR'],
        contactedAt: IN_RANGE,
        status: 'CONTACTED',
      },
    })
    accountIds.push(acc.id)
    return acc.id
  }

  beforeAll(async () => {
    const bd = await prisma.user.create({
      data: {
        email: `fvr-bd-${Date.now()}@t.local`,
        firstName: 'B',
        lastName: 'D',
        role: 'BD',
        passwordHash: 'x',
      },
    })
    const other = await prisma.user.create({
      data: {
        email: `fvr-other-${Date.now()}@t.local`,
        firstName: 'X',
        lastName: 'Y',
        role: 'BD',
        passwordHash: 'x',
      },
    })
    bdId = bd.id
    otherUserId = other.id

    await makeFiverrLead('bd-created', bdId)
    const memberOf = await makeFiverrLead('bd-member', otherUserId)
    await prisma.accountAssignment.create({ data: { accountId: memberOf, userId: bdId } })
    await makeFiverrLead('bd-unrelated', otherUserId)
  })

  afterAll(async () => {
    await prisma.accountAssignment.deleteMany({ where: { accountId: { in: accountIds } } })
    await prisma.account.deleteMany({ where: { id: { in: accountIds } } })
    await prisma.user.deleteMany({ where: { id: { in: requireIds(bdId, otherUserId) } } })
  })

  it('OWNER (no scope) sees all three seeded leads', async () => {
    const kpis = await getExecutiveSummary(resolveFilters(FILTERS, null))
    const total = kpis.find((k) => k.key === 'totalLeads')
    expect(total?.value).toBeGreaterThanOrEqual(3)
  })

  it('BD sees only leads they created or are assigned to', async () => {
    const kpis = await getExecutiveSummary(resolveFilters(FILTERS, bdId))
    const total = kpis.find((k) => k.key === 'totalLeads')
    expect(total?.value).toBe(2)
  })
})
