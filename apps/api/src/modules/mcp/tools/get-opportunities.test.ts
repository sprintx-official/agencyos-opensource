import { beforeEach, describe, expect, it, vi } from 'vitest'
import { prisma } from '../../../shared/lib/prisma'
import { getOpportunitiesTool } from './get-opportunities'

vi.mock('../../../shared/lib/prisma', () => ({
  prisma: {
    account: { findFirst: vi.fn() },
    opportunity: { count: vi.fn(), findMany: vi.fn(), findFirst: vi.fn() },
    mcpAuditLog: { create: vi.fn().mockResolvedValue(undefined) },
  },
}))

const accountMock = vi.mocked(prisma.account.findFirst)
const countMock = vi.mocked(prisma.opportunity.count)
const findManyMock = vi.mocked(prisma.opportunity.findMany)
const findFirstMock = vi.mocked(prisma.opportunity.findFirst)
const auditMock = vi.mocked(prisma.mcpAuditLog.create)

function ctx(role: string) {
  return { patId: 'pat-1', userId: 'user-1', role, scopes: [] }
}

interface ItemShape {
  description: string
  descriptionTruncated: boolean
  category: string | null
  accountId: string | null
}

interface DetailShape {
  description: string
  descriptionTruncated: boolean
}

function whereOf() {
  return (findManyMock.mock.calls[0]![0] as { where: { AND: unknown[] } }).where
}

function row(over: Record<string, unknown> = {}) {
  return {
    id: 'op-1',
    title: 'Build a Shopify app',
    description: 'x'.repeat(500),
    status: 'PURSUING',
    type: 'JOB',
    platform: 'UPWORK',
    sourceUrl: null,
    postedAt: null,
    budget: null,
    budgetType: null,
    duration: null,
    deliveryDays: null,
    conversationId: null,
    accountId: 'acc-9',
    category: 'Web',
    subcategory: 'Shopify',
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    ...over,
  }
}

beforeEach(() => {
  vi.resetAllMocks()
  auditMock.mockResolvedValue(undefined as never)
  countMock.mockResolvedValue(0)
  findManyMock.mockResolvedValue([])
})

describe('get_opportunities role gate', () => {
  it('denies BUILDER, HR, CLIENT, TEAM_LEAD', async () => {
    for (const role of ['BUILDER', 'HR', 'CLIENT', 'TEAM_LEAD']) {
      const res = await getOpportunitiesTool.run({}, ctx(role))
      expect(res.ok).toBe(false)
      if (!res.ok) expect(res.error.code).toBe('access_denied')
    }
    expect(findManyMock).not.toHaveBeenCalled()
  })

  it('allows OWNER, BD and BD interns', async () => {
    for (const role of ['OWNER', 'BD', 'BD_INTERN']) {
      const res = await getOpportunitiesTool.run({}, ctx(role))
      expect(res.ok).toBe(true)
    }
  })
})

describe('get_opportunities scoping', () => {
  it('OWNER omitted accountId → no account restriction', async () => {
    await getOpportunitiesTool.run({}, ctx('OWNER'))
    const where = whereOf()
    expect(where.AND).toContainEqual({ deletedAt: null })
    expect(JSON.stringify(where)).not.toContain('assignedToId')
  })

  it('BD omitted accountId → assigned-or-own-account scope', async () => {
    await getOpportunitiesTool.run({}, ctx('BD'))
    expect(whereOf().AND).toContainEqual({
      OR: [
        { assignedToId: 'user-1' },
        {
          account: {
            is: {
              OR: [{ createdById: 'user-1' }, { assignments: { some: { userId: 'user-1' } } }],
            },
          },
        },
      ],
    })
  })

  it('accountId present → OR(accountId, conversation.accountId) and access gate', async () => {
    accountMock.mockResolvedValue({ id: 'acc-1' } as never)
    await getOpportunitiesTool.run(
      { accountId: '00000000-0000-4000-8000-000000000001' },
      ctx('OWNER'),
    )
    expect(accountMock).toHaveBeenCalled()
    expect(whereOf().AND).toContainEqual({
      OR: [
        { accountId: '00000000-0000-4000-8000-000000000001' },
        { conversation: { accountId: '00000000-0000-4000-8000-000000000001' } },
      ],
    })
  })

  it('accountId not accessible → not_found', async () => {
    accountMock.mockResolvedValue(null as never)
    const res = await getOpportunitiesTool.run(
      { accountId: '00000000-0000-4000-8000-000000000001' },
      ctx('BD'),
    )
    expect(res.ok).toBe(false)
    if (!res.ok) expect(res.error.code).toBe('not_found')
  })
})

describe('get_opportunities filters', () => {
  it('status filter → status in', async () => {
    await getOpportunitiesTool.run({ status: ['PURSUING'] }, ctx('OWNER'))
    expect(whereOf().AND).toContainEqual({ status: { in: ['PURSUING'] } })
  })

  it('type filter → type in', async () => {
    await getOpportunitiesTool.run({ type: ['JOB'] }, ctx('OWNER'))
    expect(whereOf().AND).toContainEqual({ type: { in: ['JOB'] } })
  })
})

describe('get_opportunities output mapping', () => {
  it('truncates description to descriptionChars and flags it', async () => {
    findManyMock.mockResolvedValue([row()] as never)
    const res = await getOpportunitiesTool.run({ descriptionChars: 100 }, ctx('OWNER'))
    expect(res.ok).toBe(true)
    if (res.ok) {
      const item = (res.data as { items: ItemShape[] }).items[0]!
      expect(item.description).toHaveLength(100)
      expect(item.descriptionTruncated).toBe(true)
      expect(item.category).toBe('Web')
      expect(item.accountId).toBe('acc-9')
    }
  })

  it('does not flag when under the limit', async () => {
    findManyMock.mockResolvedValue([row({ description: 'short' })] as never)
    const res = await getOpportunitiesTool.run({}, ctx('OWNER'))
    if (res.ok) {
      const item = (res.data as { items: ItemShape[] }).items[0]!
      expect(item.description).toBe('short')
      expect(item.descriptionTruncated).toBe(false)
    }
  })
})

describe('get_opportunities single detail', () => {
  const OP_ID = '00000000-0000-4000-8000-0000000000aa'

  it('returns full description, ignores list filters', async () => {
    findFirstMock.mockResolvedValue({
      id: OP_ID,
      title: 'Big build',
      description: 'y'.repeat(900),
      status: 'PURSUING',
      type: 'JOB',
      platform: 'UPWORK',
      sourceUrl: null,
      postedAt: null,
      budget: null,
      budgetType: null,
      duration: null,
      deliveryDays: null,
      conversationId: null,
      accountId: null,
      category: null,
      subcategory: null,
    } as never)

    const res = await getOpportunitiesTool.run(
      { opportunityId: OP_ID, status: ['WON'], descriptionChars: 50 },
      ctx('OWNER'),
    )
    expect(res.ok).toBe(true)
    if (res.ok) {
      const { opportunity } = res.data as { opportunity: DetailShape }
      expect(opportunity.description).toHaveLength(900)
      expect(opportunity.descriptionTruncated).toBe(false)
    }
    expect(findManyMock).not.toHaveBeenCalled()
  })

  it('404s when not found / out of scope', async () => {
    findFirstMock.mockResolvedValue(null as never)
    const res = await getOpportunitiesTool.run({ opportunityId: OP_ID }, ctx('BD'))
    expect(res.ok).toBe(false)
    if (!res.ok) expect(res.error.code).toBe('not_found')
  })
})
