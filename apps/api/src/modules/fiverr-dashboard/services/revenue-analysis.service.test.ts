import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import type { Prisma } from '@prisma/client'
import { prisma } from '../../../shared/lib/prisma'
import { resolveFilters } from '../fiverr-dashboard.helpers'
import { getRevenueAnalysis } from './revenue-analysis.service'
import { requireId } from '../../../shared/lib/test-cleanup-guard'

const STARTED_IN = new Date('2032-04-15T12:00:00.000Z')
const STARTED_OUT = new Date('2032-03-15T12:00:00.000Z')
const CONTACTED_IN = new Date('2032-04-02T12:00:00.000Z')
const CONTACTED_BEFORE = new Date('2031-01-01T12:00:00.000Z')
const FILTERS = { from: '2032-04-01', to: '2032-04-30', channelIds: [], includeExcluded: false }

describe('getRevenueAnalysis', () => {
  let bdId: string
  const accountIds: string[] = []
  const projectIds: string[] = []

  async function makeOrder(
    name: string,
    opts: {
      budget: number
      startedOn?: Date
      contactedAt?: Date | null
      direction?: string
      platforms?: string[]
      excludedFromStats?: boolean
    },
  ): Promise<void> {
    const acc = await prisma.account.create({
      data: {
        name,
        createdById: bdId,
        direction: (opts.direction ?? 'INBOUND') as never,
        platforms: (opts.platforms ?? ['FIVERR']) as never,
        contactedAt: opts.contactedAt === undefined ? CONTACTED_IN : opts.contactedAt,
        status: 'ACTIVE',
        excludedFromStats: opts.excludedFromStats ?? false,
      } as Prisma.AccountUncheckedCreateInput,
    })
    accountIds.push(acc.id)
    const project = await prisma.project.create({
      data: { name: 'P', accountId: acc.id, createdById: bdId },
    })
    projectIds.push(project.id)
    await prisma.deliverable.create({
      data: {
        projectId: project.id,
        name: 'D',
        status: 'COMPLETED',
        order: 0,
        budget: opts.budget,
        startDate: opts.startedOn ?? STARTED_IN,
      },
    })
  }

  beforeAll(async () => {
    const bd = await prisma.user.create({
      data: {
        email: `rev-bd-${Date.now()}@t.local`,
        firstName: 'B',
        lastName: 'D',
        role: 'BD',
        passwordHash: 'x',
      },
    })
    bdId = bd.id

    // New-lead orders (contactedAt in range): 1000 + 3000
    await makeOrder('new-1', { budget: 1000, contactedAt: CONTACTED_IN })
    await makeOrder('new-2', { budget: 3000, contactedAt: CONTACTED_IN })
    // Older-lead orders (contactedAt before range): 5000
    await makeOrder('older-before', { budget: 5000, contactedAt: CONTACTED_BEFORE })
    // Null contactedAt -> Older bucket: 2000
    await makeOrder('older-null', { budget: 2000, contactedAt: null })

    // Controls
    await makeOrder('ctrl-started-out', { budget: 9999, startedOn: STARTED_OUT })
    await makeOrder('ctrl-nonfiverr', { budget: 9999, platforms: ['UPWORK'] })
    await makeOrder('ctrl-outbound', { budget: 9999, direction: 'OUTBOUND' })
    await makeOrder('ctrl-excluded', { budget: 9999, excludedFromStats: true })
  })

  afterAll(async () => {
    await prisma.deliverable.deleteMany({ where: { projectId: { in: projectIds } } })
    await prisma.project.deleteMany({ where: { id: { in: projectIds } } })
    await prisma.account.deleteMany({ where: { id: { in: accountIds } } })
    await prisma.user.deleteMany({ where: { id: requireId(bdId) } })
  })

  it('splits revenue into new-lead vs older-lead orders, excluding controls', async () => {
    const r = await getRevenueAnalysis(resolveFilters(FILTERS, bdId))
    expect(r.newLeads.totalRevenue).toBe(4000)
    expect(r.newLeads.orders).toBe(2)
    expect(r.newLeads.avgOrderValue).toBe(2000)

    expect(r.olderLeads.totalRevenue).toBe(7000)
    expect(r.olderLeads.orders).toBe(2)

    expect(r.total.totalRevenue).toBe(11_000)
    expect(r.total.orders).toBe(4)
  })
})
