import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPortfolioEntrySchema, updatePortfolioEntrySchema } from '@agencyos/validation'

const database = vi.hoisted(() => ({
  portfolioEntry: { aggregate: vi.fn(), create: vi.fn(), findUnique: vi.fn(), updateMany: vi.fn() },
  portfolioClaim: { deleteMany: vi.fn(), createMany: vi.fn() },
  portfolioEntryTerm: { deleteMany: vi.fn(), createMany: vi.fn() },
  $transaction: vi.fn(),
}))
vi.mock('../../shared/lib/prisma', () => ({ prisma: database }))

import { createPortfolioEntry, getPortfolioEntry, updatePortfolioEntry } from './portfolio.service'

const now = new Date('2026-09-26T00:00:00.000Z')
const input = {
  title: 'Portfolio',
  slug: 'portfolio',
  summary: 'Summary',
  challenge: '',
  solution: '',
  outcomes: '',
  narrative: '',
  claims: [],
  termIds: [],
  accountId: null,
  projectId: null,
  status: 'DRAFT',
  scheduledAt: null,
}
const baseRow = {
  ...input,
  id: 'entry',
  sourceCmsId: null,
  account: null,
  project: null,
  terms: [],
  assets: [],
  displayOrder: 0,
  createdAt: now,
  updatedAt: now,
  contentUpdatedAt: now,
  publishedAt: null,
  upworkPortfolioUrl: null as string | null,
  fiverrPortfolioUrl: null as string | null,
  liveUrl: null as string | null,
  appStoreUrl: null as string | null,
  playStoreUrl: null as string | null,
}

beforeEach(() => {
  vi.resetAllMocks()
  let row = { ...baseRow }
  database.$transaction.mockImplementation((operation) => operation(database))
  database.portfolioEntry.aggregate.mockResolvedValue({ _max: { displayOrder: null } })
  database.portfolioEntry.create.mockImplementation(async ({ data }) => {
    row = { ...row, ...data, claims: [], terms: [] }
    return row
  })
  database.portfolioEntry.findUnique.mockImplementation(async () => row)
  database.portfolioEntry.updateMany.mockImplementation(async ({ data }) => {
    row = {
      ...row,
      ...Object.fromEntries(Object.entries(data).filter(([, value]) => value !== undefined)),
    }
    return { count: 1 }
  })
})

describe('portfolio link persistence', () => {
  it('returns stored links on create and reload, preserves omitted links, and supports clearing', async () => {
    const created = await createPortfolioEntry(
      'actor',
      createPortfolioEntrySchema.parse({
        ...input,
        upworkPortfolioUrl: 'https://www.upwork.com/freelancers/example?p=123',
        fiverrPortfolioUrl: 'https://www.fiverr.com/users/example/portfolio',
      }),
    )
    expect(created.upworkPortfolioUrl).toBe('https://www.upwork.com/freelancers/example?p=123')
    expect((await getPortfolioEntry('entry')).fiverrPortfolioUrl).toBe(
      'https://www.fiverr.com/users/example/portfolio',
    )

    const updated = await updatePortfolioEntry(
      'actor',
      'entry',
      updatePortfolioEntrySchema.parse({
        ...input,
        expectedUpdatedAt: now.toISOString(),
        upworkPortfolioUrl: 'https://www.upwork.com/freelancers/example?p=456',
      }),
    )
    expect(updated.upworkPortfolioUrl).toBe('https://www.upwork.com/freelancers/example?p=456')
    expect(updated.fiverrPortfolioUrl).toBe('https://www.fiverr.com/users/example/portfolio')
    expect(updated.contentUpdatedAt).toBe(now.toISOString())

    const cleared = await updatePortfolioEntry(
      'actor',
      'entry',
      updatePortfolioEntrySchema.parse({
        expectedUpdatedAt: now.toISOString(),
        upworkPortfolioUrl: '',
        fiverrPortfolioUrl: null,
      }),
    )
    expect(cleared.upworkPortfolioUrl).toBeNull()
    expect(cleared.fiverrPortfolioUrl).toBeNull()

    const changed = await updatePortfolioEntry(
      'actor',
      'entry',
      updatePortfolioEntrySchema.parse({
        expectedUpdatedAt: now.toISOString(),
        summary: 'Changed story',
      }),
    )
    expect(changed.contentUpdatedAt).not.toBe(now.toISOString())
  })
})
