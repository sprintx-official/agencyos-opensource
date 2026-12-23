import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { Prisma } from '@prisma/client'
import { prisma } from '../../../shared/lib/prisma'
import { resolveFilters } from '../fiverr-dashboard.helpers'
import { getInboxVolume } from './inbox-volume.service'

const FILTERS = { from: '2030-01-01', to: '2030-01-03', channelIds: [], includeExcluded: false }

describe('getInboxVolume', () => {
  let ownerId: string
  const accountIds: string[] = []

  async function makeAccount(
    name: string,
    data: Partial<Prisma.AccountUncheckedCreateInput>,
  ): Promise<void> {
    const account = await prisma.account.create({
      data: {
        name,
        createdById: ownerId,
        direction: 'INBOUND',
        platforms: ['FIVERR'],
        contactedAt: new Date('2030-01-01T12:00:00.000Z'),
        ...data,
      },
    })
    accountIds.push(account.id)
  }

  beforeAll(async () => {
    const owner = await prisma.user.create({
      data: {
        email: `fvr-inbox-owner-${Date.now()}@t.local`,
        firstName: 'Inbox',
        lastName: 'Owner',
        role: 'OWNER',
        passwordHash: 'x',
      },
    })
    ownerId = owner.id

    await makeAccount('first-day', {})
    await makeAccount('third-day', { contactedAt: new Date('2030-01-03T12:00:00.000Z') })
    await makeAccount('excluded', { excludedFromStats: true })
    await makeAccount('out-of-range', { contactedAt: new Date('2029-12-31T12:00:00.000Z') })
    await makeAccount('non-fiverr', { platforms: ['UPWORK'] })
  }, 30_000)

  afterAll(async () => {
    await prisma.account.deleteMany({ where: { id: { in: accountIds } } })
    await prisma.user.delete({ where: { id: ownerId } })
  }, 30_000)

  it('returns an inclusive daily series with zero-volume days', async () => {
    await expect(getInboxVolume(resolveFilters(FILTERS, ownerId))).resolves.toEqual({
      points: [
        { date: '2030-01-01', count: 1 },
        { date: '2030-01-02', count: 0 },
        { date: '2030-01-03', count: 1 },
      ],
    })
  })
})
