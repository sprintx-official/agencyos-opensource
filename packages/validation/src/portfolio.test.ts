import { describe, expect, it } from 'vitest'
import {
  createPortfolioEntrySchema,
  listPortfolioEntriesSchema,
  reorderPortfolioEntriesSchema,
  updatePortfolioEntrySchema,
} from './portfolio'

const TERM_ID = '11111111-1111-4111-8111-111111111111'
const PROJECT_ID = '22222222-2222-4222-8222-222222222222'

const validEntry = {
  title: 'Northstar HQ',
  slug: 'northstar-hq',
  summary: 'A client-safe summary',
  challenge: '## Challenge',
  solution: '## Solution',
  outcomes: '## Outcomes',
  narrative: '',
  claims: [{ claim: 'Reduced handling time by 35%', evidenceNote: 'Client report' }],
  termIds: [TERM_ID],
  accountId: null,
  projectId: null,
  status: 'DRAFT' as const,
  scheduledAt: null,
}

describe('portfolio validation', () => {
  it('accepts canonical text, claims, taxonomy, and a project whose account is derived later', () => {
    expect(createPortfolioEntrySchema.parse(validEntry)).toMatchObject(validEntry)
    expect(
      createPortfolioEntrySchema.parse({ ...validEntry, projectId: PROJECT_ID, accountId: null }),
    ).toMatchObject({ projectId: PROJECT_ID, accountId: null })
  })

  it('rejects blank titles and malformed claims', () => {
    expect(() => createPortfolioEntrySchema.parse({ ...validEntry, title: ' ' })).toThrow()
    expect(() =>
      createPortfolioEntrySchema.parse({
        ...validEntry,
        claims: [{ claim: ' ', evidenceNote: '' }],
      }),
    ).toThrow()
  })

  it('rejects duplicate taxonomy assignments', () => {
    expect(() =>
      createPortfolioEntrySchema.parse({ ...validEntry, termIds: [TERM_ID, TERM_ID] }),
    ).toThrow()
  })

  it('requires a schedule time only for scheduled entries', () => {
    expect(() => createPortfolioEntrySchema.parse({ ...validEntry, status: 'SCHEDULED' })).toThrow()
    expect(
      createPortfolioEntrySchema.parse({
        ...validEntry,
        status: 'SCHEDULED',
        scheduledAt: '2026-09-01T12:00:00.000Z',
      }),
    ).toMatchObject({ status: 'SCHEDULED', scheduledAt: '2026-09-01T12:00:00.000Z' })
  })

  it('requires optimistic concurrency on updates', () => {
    expect(() => updatePortfolioEntrySchema.parse({ title: 'New title' })).toThrow()
    expect(
      updatePortfolioEntrySchema.parse({
        expectedUpdatedAt: '2026-08-27T12:00:00.000Z',
        title: ' New title ',
      }),
    ).toMatchObject({ title: 'New title' })
  })

  it('rejects duplicate reorder ids and normalizes list defaults', () => {
    expect(() =>
      reorderPortfolioEntriesSchema.parse({
        entries: [
          { id: PROJECT_ID, displayOrder: 0 },
          { id: PROJECT_ID, displayOrder: 1 },
        ],
      }),
    ).toThrow()
    expect(listPortfolioEntriesSchema.parse({})).toMatchObject({ page: 1, limit: 50 })
  })
})

describe('portfolio platform links', () => {
  it('accepts and trims both links while keeping them optional', () => {
    expect(
      createPortfolioEntrySchema.parse({
        ...validEntry,
        upworkPortfolioUrl: ' https://www.upwork.com/freelancers/example?p=123 ',
        fiverrPortfolioUrl: 'https://www.fiverr.com/users/example/portfolio',
      }),
    ).toMatchObject({
      upworkPortfolioUrl: 'https://www.upwork.com/freelancers/example?p=123',
      fiverrPortfolioUrl: 'https://www.fiverr.com/users/example/portfolio',
    })
    expect(createPortfolioEntrySchema.safeParse(validEntry).success).toBe(true)
  })

  it('clears blank links and preserves omitted update fields', () => {
    expect(
      updatePortfolioEntrySchema.parse({
        expectedUpdatedAt: '2026-09-26T00:00:00.000Z',
        upworkPortfolioUrl: '  ',
        fiverrPortfolioUrl: null,
      }),
    ).toMatchObject({ upworkPortfolioUrl: null, fiverrPortfolioUrl: null })
    const patch = updatePortfolioEntrySchema.parse({
      expectedUpdatedAt: '2026-09-26T00:00:00.000Z',
      title: 'Updated',
    })
    expect(patch).not.toHaveProperty('upworkPortfolioUrl')
    expect(patch).not.toHaveProperty('fiverrPortfolioUrl')
  })

  it.each([
    'not a link',
    'javascript:alert(1)',
    'ftp://example.com',
    'https://example.com/' + 'x'.repeat(2048),
  ])('rejects invalid or oversized platform links: %s', (url) => {
    for (const field of ['upworkPortfolioUrl', 'fiverrPortfolioUrl']) {
      expect(createPortfolioEntrySchema.safeParse({ ...validEntry, [field]: url }).success).toBe(
        false,
      )
      expect(
        updatePortfolioEntrySchema.safeParse({
          expectedUpdatedAt: '2026-09-26T00:00:00.000Z',
          [field]: url,
        }).success,
      ).toBe(false)
    }
  })
})
