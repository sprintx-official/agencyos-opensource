import { describe, expect, it, vi } from 'vitest'
import { createRedactor, publicPortfolioSlug, redactionTerms, slugify } from './portfolio-redaction'
import { serializePublicCaseStudy, serializePublicPortfolio } from './portfolio-public.serializer'
import { getPublicCaseStudy, listPublicPortfolio } from './portfolio-public.service'
import type { PublicPortfolioRow } from './portfolio.serializer'

const presign = vi.fn(async (key: string) => `https://r2.example/${key}`)
const date = new Date('2026-01-01T00:00:00.000Z')

function asset(role: string, key: string, altText: string | null = null, position = 0) {
  return {
    id: `${role}-${position}`,
    role,
    position,
    altText,
    attachment: { storageKey: key, mimeType: 'image/png' },
  }
}

function row(overrides: Partial<PublicPortfolioRow> = {}): PublicPortfolioRow {
  return {
    id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    sourceCmsId: 'legacy-id',
    title: 'Lumina App',
    slug: 'lumina-app',
    summary: 'Lumina lets agents fix photos. Built for LUMINA.',
    visibility: 'ANONYMOUS',
    anonymousName: 'Real-estate photo editor',
    tagline: 'The Lumina app in your pocket',
    accentColor: '#112233',
    heroBg: null,
    shareToken: 'share-secret',
    account: { name: 'Acme Realty LLC' },
    caseStudy: {
      sector: 'Real estate',
      kind: 'Mobile app',
      services: ['Mobile app'],
      about: { intro: 'Lumina is used by Acme Realty LLC.', parts: [] },
      problem: [],
      solution: [],
      results: [],
      challenges: [],
      stack: [],
      process: [],
      quote: {
        text: 'Lumina changed everything',
        name: 'Jane Doe',
        role: 'CEO, Lumina',
        photoAssetId: 'QUOTE_PHOTO-0',
      },
      next: ['bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'],
    },
    createdAt: date,
    updatedAt: date,
    publishedAt: date,
    terms: [],
    assets: [
      asset('CASE_STUDY', 'pdf-key'),
      asset('COVER_IMAGE', 'cover-key', 'Lumina on a phone'),
      asset('DARK_LOGO', 'dark-key'),
      asset('LIGHT_LOGO', 'light-key'),
      asset('QUOTE_PHOTO', 'quote-key', 'Jane'),
      asset('GALLERY', 'g2', 'Second', 1),
      asset('GALLERY', 'g1', 'First Lumina screen', 0),
    ],
    ...overrides,
  }
}

describe('portfolio redaction helpers', () => {
  it('derives brand stems from titles and account names', () => {
    expect(redactionTerms('Lumina App', 'Acme Realty LLC')).toEqual(
      expect.arrayContaining(['Lumina App', 'Lumina', 'Acme Realty LLC']),
    )
    expect(redactionTerms('NorthstarHQ (Console 360)')).toEqual(
      expect.arrayContaining(['NorthstarHQ', 'Console 360']),
    )
    expect(redactionTerms('Paint Shop AI Chatbot')).toContain('Paint Shop')
  })

  it('replaces whole words case-insensitively only', () => {
    const redact = createRedactor(['Iris'], 'Eye clinic app')
    expect(redact('IRIS helps clinics; irises are not touched.')).toBe(
      'Eye clinic app helps clinics; irises are not touched.',
    )
  })

  it('uses the slug column for named entries and a hashed anonymous slug otherwise', () => {
    const base = { id: 'x', slug: 'northwind', anonymousName: 'School video platform' }
    expect(publicPortfolioSlug({ ...base, visibility: 'PUBLIC' })).toBe('northwind')
    expect(publicPortfolioSlug({ ...base, visibility: 'PRIVATE' })).toBe('northwind')
    const anonymous = publicPortfolioSlug({ ...base, visibility: 'ANONYMOUS' })
    expect(anonymous).toMatch(/^school-video-platform-[0-9a-f]{6}$/)
    expect(anonymous).not.toContain('northwind')
    expect(slugify('Café  Ops!')).toBe('cafe-ops')
  })
})

describe('public portfolio serialization', () => {
  it('strips every client identifier from an anonymous list item', async () => {
    const item = await serializePublicPortfolio(row(), { presign })
    const json = JSON.stringify(item)

    expect(item.title).toBe('Real-estate photo editor')
    expect(json).not.toMatch(/lumina|acme realty/i)
    expect(item.portfolio).toBeNull()
    expect(item.darkLogo).toBeNull()
    expect(item.lightLogo).toBeNull()
    expect(item.image?.url).toBe('https://r2.example/cover-key')
    expect(item).not.toHaveProperty('shareToken')
    expect(item.hasCaseStudy).toBe(true)
  })

  it('keeps names, logos and the PDF for public entries', async () => {
    const item = await serializePublicPortfolio(row({ visibility: 'PUBLIC' }), { presign })

    expect(item.title).toBe('Lumina App')
    expect(item.slug).toBe('lumina-app')
    expect(item.portfolio?.url).toBe('https://r2.example/pdf-key')
    expect(item.darkLogo?.url).toBe('https://r2.example/dark-key')
  })

  it('exposes the share token only for private entries when asked', async () => {
    const privateRow = row({ visibility: 'PRIVATE' })
    expect(await serializePublicPortfolio(privateRow, { presign })).not.toHaveProperty('shareToken')
    expect(
      (await serializePublicPortfolio(privateRow, { presign, includeShareToken: true })).shareToken,
    ).toBe('share-secret')
  })

  it('anonymises the full case study and orders the gallery', async () => {
    const study = await serializePublicCaseStudy(row(), [{ id: 'n', slug: 'next-1' }], presign)
    const json = JSON.stringify(study)

    expect(json).not.toMatch(/lumina|acme realty|jane doe|share-secret|storageKey/i)
    expect(study.caseStudy?.quote).toEqual({
      text: 'Real-estate photo editor changed everything',
      name: '',
      role: '',
    })
    expect(study.caseStudy).not.toHaveProperty('next')
    expect(study.assets.quotePhoto).toBeNull()
    expect(study.assets.pdf).toBeNull()
    expect(study.assets.gallery.map((image) => image.url)).toEqual([
      'https://r2.example/g1',
      'https://r2.example/g2',
    ])
    expect(study.next).toEqual([{ id: 'n', slug: 'next-1' }])
  })

  it('keeps the quote and its photo for public case studies', async () => {
    const study = await serializePublicCaseStudy(row({ visibility: 'PUBLIC' }), [], presign)

    expect(study.caseStudy?.quote).toEqual({
      text: 'Lumina changed everything',
      name: 'Jane Doe',
      role: 'CEO, Lumina',
    })
    expect(study.assets.quotePhoto?.url).toBe('https://r2.example/quote-key')
  })
})

describe('public portfolio service', () => {
  function database(candidates: unknown[]) {
    return {
      portfolioEntry: {
        findMany: vi.fn(async (args: { select?: unknown; include?: unknown }) =>
          args.select ? candidates : [],
        ),
        count: vi.fn().mockResolvedValue(0),
      },
    }
  }
  const candidate = {
    id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    sourceCmsId: null,
    slug: 'secret-project',
    anonymousName: '',
    shareToken: 'share-secret',
  }

  it('excludes private entries from the list unless asked', async () => {
    const db = database([])
    await listPublicPortfolio(1, 100, {}, db)
    expect(db.portfolioEntry.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { status: 'PUBLISHED', visibility: { not: 'PRIVATE' } },
      }),
    )
    await listPublicPortfolio(1, 100, { includePrivate: true }, db)
    expect(db.portfolioEntry.findMany).toHaveBeenLastCalledWith(
      expect.objectContaining({ where: { status: 'PUBLISHED' } }),
    )
  })

  it('filters by featured flag and taxonomy term names', async () => {
    const db = database([])
    await listPublicPortfolio(1, 100, { featured: true, terms: { industry: ' Real Estate ' } }, db)
    expect(db.portfolioEntry.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          status: 'PUBLISHED',
          visibility: { not: 'PRIVATE' },
          featured: true,
          AND: [{ terms: { some: { term: { kind: 'INDUSTRY', normalizedName: 'real estate' } } } }],
        },
        orderBy: [{ displayOrder: 'asc' }, { publishedAt: 'desc' }],
      }),
    )
  })

  it('hides private case studies without the right share token', async () => {
    const db = database([{ ...candidate, visibility: 'PRIVATE' }])

    await expect(getPublicCaseStudy('secret-project', undefined, db)).rejects.toMatchObject({
      code: 'NOT_FOUND',
    })
    await expect(getPublicCaseStudy('secret-project', 'wrong', db)).rejects.toMatchObject({
      code: 'NOT_FOUND',
    })
  })

  it('never resolves an anonymous entry by its real slug', async () => {
    const db = database([{ ...candidate, visibility: 'ANONYMOUS', anonymousName: 'Ops tool' }])

    await expect(getPublicCaseStudy('secret-project', undefined, db)).rejects.toMatchObject({
      code: 'NOT_FOUND',
    })
  })
})
