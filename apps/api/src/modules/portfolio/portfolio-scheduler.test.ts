import { describe, expect, it, vi } from 'vitest'
import { publishScheduledPortfolioEntries } from './portfolio-scheduler'

describe('portfolio scheduler', () => {
  it('publishes only due scheduled entries and is idempotent', async () => {
    const publishable = {
      id: 'entry-1',
      updatedById: 'user-1',
      title: 'Title',
      summary: 'Summary',
      challenge: 'Challenge',
      solution: 'Solution',
      outcomes: 'Outcomes',
      terms: [{ term: { kind: 'TAG' } }],
      assets: [{ role: 'COVER_IMAGE' }, { role: 'CASE_STUDY' }],
    }
    const findMany = vi
      .fn()
      .mockResolvedValueOnce([publishable, { ...publishable, id: 'bad', challenge: '' }])
      .mockResolvedValueOnce([])
    const updateMany = vi.fn().mockResolvedValue({ count: 1 })
    const database = { portfolioEntry: { findMany, updateMany } }
    const now = new Date('2026-08-27T12:00:00.000Z')

    await expect(publishScheduledPortfolioEntries(now, database)).resolves.toEqual({
      published: 1,
      rejected: 1,
    })
    await expect(publishScheduledPortfolioEntries(now, database)).resolves.toEqual({
      published: 0,
      rejected: 0,
    })
    expect(updateMany).toHaveBeenCalledWith({
      where: { id: 'entry-1', status: 'SCHEDULED', scheduledAt: { lte: now } },
      data: { status: 'PUBLISHED', publishedAt: now, publishedById: 'user-1', scheduledAt: null },
    })
  })
})
