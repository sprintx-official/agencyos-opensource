import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import type { Prisma } from '@prisma/client'
import { prisma } from '../../../shared/lib/prisma'
import { getPipelineAnalysis } from './pipeline-analysis.service'
import { requireIds } from '../../../shared/lib/test-cleanup-guard'

const NOW = new Date('2030-03-01T00:00:00.000Z').getTime()
const POSTED_30D_AGO = new Date(NOW - 30 * 24 * 60 * 60 * 1000)
const POSTED_10D_AGO = new Date(NOW - 10 * 24 * 60 * 60 * 1000)
const LONG_AGO_CONTACT = new Date('2020-01-01T00:00:00.000Z')

describe('getPipelineAnalysis', () => {
  let ownerId: string
  let bdId: string
  const accountIds: string[] = []
  const opportunityIds: string[] = []

  async function makeAccount(
    name: string,
    data: Partial<Prisma.AccountUncheckedCreateInput> = {},
  ): Promise<string> {
    const acc = await prisma.account.create({
      data: {
        name,
        createdById: bdId,
        direction: 'INBOUND',
        platforms: ['FIVERR'],
        contactedAt: LONG_AGO_CONTACT,
        ...data,
      },
    })
    accountIds.push(acc.id)
    return acc.id
  }

  async function makeOpp(
    accountId: string,
    status: string,
    budget: number | null,
    postedAt: Date | null = POSTED_10D_AGO,
  ): Promise<void> {
    const opp = await prisma.opportunity.create({
      data: {
        title: `opp-${status}-${budget}`,
        description: 'd',
        type: 'INBOUND_INQUIRY',
        platform: 'FIVERR',
        status,
        budget,
        postedAt,
        accountId,
      } as Prisma.OpportunityUncheckedCreateInput,
    })
    opportunityIds.push(opp.id)
  }

  beforeAll(async () => {
    const owner = await prisma.user.create({
      data: {
        email: `pl-owner-${Date.now()}@t.local`,
        firstName: 'O',
        lastName: 'W',
        role: 'OWNER',
        passwordHash: 'x',
      },
    })
    ownerId = owner.id
    const bd = await prisma.user.create({
      data: {
        email: `pl-bd-${Date.now()}@t.local`,
        firstName: 'B',
        lastName: 'D',
        role: 'BD',
        passwordHash: 'x',
      },
    })
    bdId = bd.id

    const acc = await makeAccount('pl-main')
    // active pipeline: INBOX 300, PURSUING 1500, APPLIED 3000, INTERVIEWING 7000, IN_PROGRESS 12000
    await makeOpp(acc, 'INBOX', 300, POSTED_30D_AGO)
    await makeOpp(acc, 'PURSUING', 1500, POSTED_10D_AGO)
    await makeOpp(acc, 'APPLIED', 3000, POSTED_10D_AGO)
    await makeOpp(acc, 'INTERVIEWING', 7000, POSTED_10D_AGO)
    await makeOpp(acc, 'IN_PROGRESS', 12_000, POSTED_10D_AGO)
    // terminal
    await makeOpp(acc, 'WON', 5000)
    await makeOpp(acc, 'WON', 5000)
    await makeOpp(acc, 'LOST', 2000)
    await makeOpp(acc, 'SKIPPED', 9999)

    // controls — must be excluded
    const excluded = await makeAccount('pl-excluded', { excludedFromStats: true })
    await makeOpp(excluded, 'PURSUING', 50_000)
    const nonFiverr = await makeAccount('pl-nonfiverr', { platforms: ['UPWORK'] })
    await makeOpp(nonFiverr, 'PURSUING', 50_000)
    const outbound = await makeAccount('pl-outbound', { direction: 'OUTBOUND' })
    await makeOpp(outbound, 'PURSUING', 50_000)
  })

  afterAll(async () => {
    await prisma.opportunity.deleteMany({ where: { id: { in: opportunityIds } } })
    await prisma.account.deleteMany({ where: { id: { in: accountIds } } })
    await prisma.user.deleteMany({ where: { id: { in: requireIds(ownerId, bdId) } } })
  })

  it('sums active pipeline value and count, ignoring terminal and controls', async () => {
    const r = await getPipelineAnalysis({ scopeUserId: bdId, includeExcluded: false, now: NOW })
    expect(r.activeCount).toBe(5)
    expect(r.totalPipelineValue).toBe(300 + 1500 + 3000 + 7000 + 12_000)
  })

  it('in-progress value = engaged subset (APPLIED+INTERVIEWING+IN_PROGRESS)', async () => {
    const r = await getPipelineAnalysis({ scopeUserId: bdId, includeExcluded: false, now: NOW })
    expect(r.inProgressValue).toBe(3000 + 7000 + 12_000)
  })

  it('lost value and win rate (by count and value)', async () => {
    const r = await getPipelineAnalysis({ scopeUserId: bdId, includeExcluded: false, now: NOW })
    expect(r.lostValue).toBe(2000)
    expect(r.winRate.wonCount).toBe(2)
    expect(r.winRate.lostCount).toBe(1)
    expect(r.winRate.byCount).toBeCloseTo(66.7, 1)
    expect(r.winRate.byValue).toBeCloseTo(83.3, 1)
  })

  it('avg deal size and histogram bucket the active deals', async () => {
    const r = await getPipelineAnalysis({ scopeUserId: bdId, includeExcluded: false, now: NOW })
    expect(r.avgDealSize).toBe(Math.round((300 + 1500 + 3000 + 7000 + 12_000) / 5))
    const counts = Object.fromEntries(r.dealSize.buckets.map((b) => [b.key, b.count]))
    expect(counts.lt500).toBe(1)
    expect(counts['500to2k']).toBe(1)
    expect(counts['2kto5k']).toBe(1)
    expect(counts['5kto10k']).toBe(1)
    expect(counts.gt10k).toBe(1)
  })

  it('avg age uses postedAt (received date)', async () => {
    const r = await getPipelineAnalysis({ scopeUserId: bdId, includeExcluded: false, now: NOW })
    // four posted 10 days ago, one posted 30 days ago → avg 14
    expect(r.avgAgeDays).toBe(14)
  })

  it('top open deals sorted by budget desc', async () => {
    const r = await getPipelineAnalysis({ scopeUserId: bdId, includeExcluded: false, now: NOW })
    expect(r.topOpenDeals[0]?.budget).toBe(12_000)
    expect(r.topOpenDeals.map((d) => d.budget)).toEqual([12_000, 7000, 3000, 1500, 300])
  })
})
