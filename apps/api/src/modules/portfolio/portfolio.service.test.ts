import { describe, expect, it, vi } from 'vitest'
import {
  PortfolioServiceError,
  assertPortfolioPublishable,
  reorderPortfolioEntries,
  resolvePortfolioAccount,
} from './portfolio.service'
import { serializePortfolioEntry } from './portfolio.serializer'
import { serializePublicPortfolio } from './portfolio-public.serializer'

const PROJECT_ID = '22222222-2222-4222-8222-222222222222'

describe('portfolio lifecycle service', () => {
  it('derives the account from a selected project', async () => {
    const database = {
      project: { findFirst: vi.fn().mockResolvedValue({ id: PROJECT_ID, accountId: 'account-a' }) },
    }

    await expect(resolvePortfolioAccount(database, null, PROJECT_ID)).resolves.toBe('account-a')
  })

  it('rejects a project that belongs to a different selected account', async () => {
    const database = {
      project: { findFirst: vi.fn().mockResolvedValue({ id: PROJECT_ID, accountId: 'account-b' }) },
    }

    await expect(resolvePortfolioAccount(database, 'account-a', PROJECT_ID)).rejects.toMatchObject({
      code: 'VALIDATION',
    })
  })

  it('requires canonical text, public taxonomy, cover, and case study before publishing', () => {
    const incomplete = {
      title: 'Northstar HQ',
      summary: 'Summary',
      challenge: '',
      solution: 'Solution',
      outcomes: 'Outcomes',
      terms: [{ term: { kind: 'TAG' } }],
      assets: [{ role: 'COVER_IMAGE' }],
    }

    expect(() => assertPortfolioPublishable(incomplete)).toThrowError(PortfolioServiceError)
    expect(() =>
      assertPortfolioPublishable({
        ...incomplete,
        challenge: 'Challenge',
        assets: [{ role: 'COVER_IMAGE' }, { role: 'CASE_STUDY' }],
      }),
    ).not.toThrow()
  })

  it('requires an anonymous name before publishing an anonymous entry', () => {
    const entry = {
      title: 'Northstar HQ',
      summary: 'Summary',
      challenge: 'Challenge',
      solution: 'Solution',
      outcomes: 'Outcomes',
      terms: [{ term: { kind: 'TAG' } }],
      assets: [{ role: 'COVER_IMAGE' }, { role: 'CASE_STUDY' }],
      visibility: 'ANONYMOUS',
      anonymousName: ' ',
    }
    expect(() => assertPortfolioPublishable(entry)).toThrowError(PortfolioServiceError)
    expect(() =>
      assertPortfolioPublishable({ ...entry, anonymousName: 'Hospital staffing platform' }),
    ).not.toThrow()
  })

  it('reorders every requested entry in one transaction', async () => {
    const update = vi.fn().mockResolvedValue({})
    const database = {
      $transaction: vi.fn(
        async (operation: (tx: { portfolioEntry: { update: typeof update } }) => Promise<void>) =>
          operation({ portfolioEntry: { update } }),
      ),
    }

    await reorderPortfolioEntries(
      [
        { id: '11111111-1111-4111-8111-111111111111', displayOrder: 1 },
        { id: PROJECT_ID, displayOrder: 0 },
      ],
      database,
    )

    expect(update).toHaveBeenCalledTimes(2)
    expect(database.$transaction).toHaveBeenCalledTimes(1)
  })

  it('preserves legacy public ids and excludes internal relationships', async () => {
    const item = await serializePublicPortfolio({
      id: 'new-uuid',
      sourceCmsId: 'legacy-mongo-id',
      title: 'Northstar HQ',
      summary: 'Summary',
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
      updatedAt: new Date('2026-02-01T00:00:00.000Z'),
      publishedAt: new Date('2026-02-01T00:00:00.000Z'),
      accountId: 'private-account',
      projectId: 'private-project',
      terms: [],
      assets: [],
    })

    expect(item.id).toBe('legacy-mongo-id')
    expect(item).not.toHaveProperty('accountId')
    expect(item).not.toHaveProperty('projectId')
  })

  it('serializes internal entries with an attachment freshness flag', async () => {
    const value = await serializePortfolioEntry({
      id: 'entry-1',
      sourceCmsId: null,
      title: 'Northstar HQ',
      slug: 'northstar-hq',
      summary: 'Summary',
      challenge: 'Challenge',
      solution: 'Solution',
      outcomes: 'Outcomes',
      narrative: '',
      visibility: 'PUBLIC',
      anonymousName: '',
      tagline: '',
      accentColor: null,
      heroBg: null,
      caseStudy: null,
      shareToken: 'token',
      upworkPortfolioUrl: null,
      fiverrPortfolioUrl: null,
      liveUrl: null,
      appStoreUrl: null,
      playStoreUrl: null,
      status: 'DRAFT',
      displayOrder: 0,
      featured: false,
      scheduledAt: null,
      publishedAt: null,
      accountId: null,
      projectId: null,
      account: null,
      project: null,
      contentUpdatedAt: new Date('2026-02-01T00:00:00.000Z'),
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
      updatedAt: new Date('2026-02-01T00:00:00.000Z'),
      claims: [],
      terms: [],
      assets: [],
    })

    expect(value.caseStudyOutdated).toBe(false)
    expect(value.visibility).toBe('PUBLIC')
    expect(value.challenge).toBe('Challenge')
  })
})
