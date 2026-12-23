import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import type { Prisma } from '@prisma/client'
import { prisma } from '../../../shared/lib/prisma'
import { resolveFilters } from '../fiverr-dashboard.helpers'
import { getTeamPerformance } from './team-performance.service'
import { requireIds } from '../../../shared/lib/test-cleanup-guard'

const IN_RANGE = new Date('2031-02-15T12:00:00.000Z')
const FILTERS = { from: '2031-02-01', to: '2031-02-28', channelIds: [], includeExcluded: false }

describe('getTeamPerformance', () => {
  let bdId: string
  let ownerAId: string
  let ownerBId: string
  const accountIds: string[] = []
  const projectIds: string[] = []
  const opportunityIds: string[] = []

  async function makeLead(
    name: string,
    primaryOwnerId: string,
    opts: {
      status?: string
      booked?: boolean
      opportunity?: number
    } = {},
  ): Promise<void> {
    const acc = await prisma.account.create({
      data: {
        name,
        createdById: bdId,
        primaryOwnerId,
        direction: 'INBOUND',
        platforms: ['FIVERR'],
        contactedAt: IN_RANGE,
        status: (opts.status ?? 'CONTACTED') as never,
      },
    })
    accountIds.push(acc.id)
    if (opts.booked) {
      const project = await prisma.project.create({
        data: { name: 'P', accountId: acc.id, createdById: bdId },
      })
      projectIds.push(project.id)
      await prisma.deliverable.create({
        data: {
          projectId: project.id,
          name: 'D',
          status: 'IN_PROGRESS',
          order: 0,
          bookingMonth: IN_RANGE,
        },
      })
    }
    if (opts.opportunity !== undefined) {
      const opp = await prisma.opportunity.create({
        data: {
          title: 'opp',
          description: 'd',
          type: 'INBOUND_INQUIRY',
          platform: 'FIVERR',
          status: 'PURSUING',
          budget: opts.opportunity,
          accountId: acc.id,
        } as Prisma.OpportunityUncheckedCreateInput,
      })
      opportunityIds.push(opp.id)
    }
  }

  beforeAll(async () => {
    const bd = await prisma.user.create({
      data: {
        email: `tp-bd-${Date.now()}@t.local`,
        firstName: 'B',
        lastName: 'D',
        role: 'BD',
        passwordHash: 'x',
      },
    })
    bdId = bd.id
    const a = await prisma.user.create({
      data: {
        email: `tp-a-${Date.now()}@t.local`,
        firstName: 'Alice',
        lastName: 'Owner',
        role: 'BD',
        passwordHash: 'x',
      },
    })
    const b = await prisma.user.create({
      data: {
        email: `tp-b-${Date.now()}@t.local`,
        firstName: 'Bob',
        lastName: 'Owner',
        role: 'BD',
        passwordHash: 'x',
      },
    })
    ownerAId = a.id
    ownerBId = b.id

    // Alice: 3 leads, 1 won (booked), 1 lost, 1 in-progress; pipeline 2000
    await makeLead('a-won', ownerAId, { status: 'ACTIVE', booked: true, opportunity: 2000 })
    await makeLead('a-lost', ownerAId, { status: 'LOST' })
    await makeLead('a-prog', ownerAId, { status: 'CONTACTED' })

    // Bob: 2 leads, 0 won, 1 in-progress, pipeline 500 + 1500
    await makeLead('b-prog', ownerBId, { status: 'ENGAGED', opportunity: 500 })
    await makeLead('b-prog2', ownerBId, { status: 'INQUIRY', opportunity: 1500 })

    // No primary owner — must be excluded from team performance
    const orphan = await prisma.account.create({
      data: {
        name: 'orphan',
        createdById: bdId,
        direction: 'INBOUND',
        platforms: ['FIVERR'],
        contactedAt: IN_RANGE,
        status: 'CONTACTED',
      },
    })
    accountIds.push(orphan.id)
  })

  afterAll(async () => {
    await prisma.opportunity.deleteMany({ where: { id: { in: opportunityIds } } })
    await prisma.deliverable.deleteMany({ where: { projectId: { in: projectIds } } })
    await prisma.project.deleteMany({ where: { id: { in: projectIds } } })
    await prisma.account.deleteMany({ where: { id: { in: accountIds } } })
    await prisma.user.deleteMany({ where: { id: { in: requireIds(bdId, ownerAId, ownerBId) } } })
  })

  it('groups by primaryOwnerId and excludes unowned accounts', async () => {
    const r = await getTeamPerformance(resolveFilters(FILTERS, bdId))
    const ids = r.members.map((m) => m.id).sort()
    expect(ids).toEqual([ownerAId, ownerBId].sort())
  })

  it('computes per-owner leads/won/lost/in-progress/conversion', async () => {
    const r = await getTeamPerformance(resolveFilters(FILTERS, bdId))
    const alice = r.members.find((m) => m.id === ownerAId)
    expect(alice?.leads).toBe(3)
    expect(alice?.won).toBe(1)
    expect(alice?.lost).toBe(1)
    expect(alice?.inProgress).toBe(1)
    expect(alice?.conversion).toBeCloseTo(33.3, 1)
    expect(alice?.name).toBe('Alice Owner')
  })

  it('sums pipeline value from each owner active opportunities', async () => {
    const r = await getTeamPerformance(resolveFilters(FILTERS, bdId))
    expect(r.members.find((m) => m.id === ownerAId)?.pipelineValue).toBe(2000)
    expect(r.members.find((m) => m.id === ownerBId)?.pipelineValue).toBe(2000)
  })
})
