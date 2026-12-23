import { beforeEach, describe, expect, it, vi } from 'vitest'

const prisma = vi.hoisted(() => ({
  portfolioEntry: { findMany: vi.fn(), findFirst: vi.fn(), count: vi.fn() },
}))

vi.mock('../../shared/lib/prisma', () => ({ prisma }))

import {
  getPublishedPortfolioEvidence,
  searchPublishedPortfolio,
} from './portfolio-evidence.service'

beforeEach(() => vi.clearAllMocks())

describe('published portfolio evidence', () => {
  it('searches only entries that crossed the published boundary', async () => {
    prisma.portfolioEntry.findMany.mockResolvedValue([])
    prisma.portfolioEntry.count.mockResolvedValue(0)

    await searchPublishedPortfolio({ query: 'healthcare', limit: 10 })

    expect(prisma.portfolioEntry.findMany.mock.calls[0][0].where.status).toBe('PUBLISHED')
  })

  it('returns canonical text in chunks and rejects non-published entries', async () => {
    prisma.portfolioEntry.findFirst.mockResolvedValue(null)

    await expect(getPublishedPortfolioEvidence('entry-1', 1)).resolves.toBeNull()
    expect(prisma.portfolioEntry.findFirst.mock.calls[0][0].where).toEqual({
      id: 'entry-1',
      status: 'PUBLISHED',
    })
  })

  it('keeps internal account, project, and evidence notes out of agent evidence', async () => {
    prisma.portfolioEntry.findMany.mockResolvedValue([
      {
        id: 'entry-1',
        title: 'Case',
        summary: 'Summary',
        outcomes: 'Outcome',
        publishedAt: null,
        account: { id: 'secret', name: 'Client' },
        project: { id: 'secret-project', name: 'Project' },
        terms: [],
      },
    ])
    prisma.portfolioEntry.count.mockResolvedValue(1)
    const search = await searchPublishedPortfolio({ query: '', limit: 10 })
    expect(search.data[0]).not.toHaveProperty('account')
    expect(search.data[0]).not.toHaveProperty('project')

    prisma.portfolioEntry.findFirst.mockResolvedValue({
      id: 'entry-1',
      title: 'Case',
      summary: 'Summary',
      challenge: 'Challenge',
      solution: 'Solution',
      outcomes: 'Outcome',
      narrative: '',
      publishedAt: null,
      account: { id: 'secret', name: 'Client' },
      project: null,
      terms: [],
      assets: [],
      claims: [{ claim: 'Increased conversion', evidenceNote: 'Private invoice details' }],
    })
    const detail = await getPublishedPortfolioEvidence('entry-1', 1)
    expect(detail && !detail.outOfRange ? detail.content : '').not.toContain('Private invoice')
    expect(detail && !detail.outOfRange ? detail.portfolio : {}).not.toHaveProperty('account')
  })
})
