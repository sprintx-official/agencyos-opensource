import { timingSafeEqual } from 'node:crypto'
import type { PortfolioTermKind, Prisma } from '@prisma/client'
import type { PortfolioCaseStudy } from '@agencyos/types'
import { prisma } from '../../shared/lib/prisma'
import { publicPortfolioSlug } from './portfolio-redaction'
import { serializePublicCaseStudy, serializePublicPortfolio } from './portfolio-public.serializer'
import { normalizePortfolioTerm, PortfolioServiceError } from './portfolio.service'
import type { PublicPortfolioRow } from './portfolio.serializer'

const publicPortfolioInclude = {
  account: { select: { name: true } },
  terms: { orderBy: { position: 'asc' as const }, include: { term: true } },
  assets: {
    include: { attachment: { select: { storageKey: true, mimeType: true } } },
    orderBy: [{ role: 'asc' as const }, { position: 'asc' as const }],
  },
} satisfies Prisma.PortfolioEntryInclude

interface PublicPortfolioDatabase {
  portfolioEntry: {
    findMany(args: unknown): Promise<unknown[]>
    count(args: unknown): Promise<number>
  }
}

const defaultDatabase = prisma as unknown as PublicPortfolioDatabase

export function safeEqual(left: string, right: string): boolean {
  const a = Buffer.from(left)
  const b = Buffer.from(right)
  return a.length === b.length && timingSafeEqual(a, b)
}

export const PUBLIC_TERM_FILTERS = {
  category: 'CATEGORY',
  portfolioCategory: 'PORTFOLIO_CATEGORY',
  tag: 'TAG',
  service: 'SERVICE',
  industry: 'INDUSTRY',
  technology: 'TECHNOLOGY',
} as const satisfies Record<string, PortfolioTermKind>

export type PublicTermFilters = Partial<Record<keyof typeof PUBLIC_TERM_FILTERS, string>>

export interface PublicPortfolioListOptions {
  includePrivate?: boolean
  featured?: boolean
  terms?: PublicTermFilters
}

function termFilters(terms: PublicTermFilters = {}): Prisma.PortfolioEntryWhereInput[] {
  return Object.entries(terms).flatMap(([key, name]) =>
    name
      ? [
          {
            terms: {
              some: {
                term: {
                  kind: PUBLIC_TERM_FILTERS[key as keyof typeof PUBLIC_TERM_FILTERS],
                  normalizedName: normalizePortfolioTerm(name),
                },
              },
            },
          },
        ]
      : [],
  )
}

export async function listPublicPortfolio(
  page: number,
  limit: number,
  options: PublicPortfolioListOptions = {},
  database: PublicPortfolioDatabase = defaultDatabase,
) {
  const where: Prisma.PortfolioEntryWhereInput = {
    status: 'PUBLISHED',
    ...(options.includePrivate ? {} : { visibility: { not: 'PRIVATE' } }),
    ...(options.featured === undefined ? {} : { featured: options.featured }),
  }
  const terms = termFilters(options.terms)
  if (terms.length) where.AND = terms
  const [rows, total] = await Promise.all([
    database.portfolioEntry.findMany({
      where,
      include: publicPortfolioInclude,
      orderBy: [{ displayOrder: 'asc' }, { publishedAt: 'desc' }],
      skip: (page - 1) * limit,
      take: limit,
    }),
    database.portfolioEntry.count({ where }),
  ])
  return {
    data: await Promise.all(
      (rows as PublicPortfolioRow[]).map((row) =>
        serializePublicPortfolio(row, { includeShareToken: options.includePrivate }),
      ),
    ),
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
  }
}

interface SlugCandidate {
  id: string
  sourceCmsId: string | null
  slug: string
  visibility: string
  anonymousName: string
}

const candidateSelect = {
  id: true,
  sourceCmsId: true,
  slug: true,
  visibility: true,
  anonymousName: true,
} as const

async function resolveNext(
  ids: string[] | undefined,
  selfId: string,
  database: PublicPortfolioDatabase,
) {
  const wanted = (ids ?? []).filter((id) => id !== selfId)
  if (wanted.length === 0) return []
  const rows = (await database.portfolioEntry.findMany({
    where: { id: { in: wanted }, status: 'PUBLISHED', visibility: { not: 'PRIVATE' } },
    select: candidateSelect,
  })) as SlugCandidate[]
  return wanted
    .map((id) => rows.find((row) => row.id === id))
    .filter((row): row is SlugCandidate => Boolean(row))
    .map((row) => ({ id: row.sourceCmsId ?? row.id, slug: publicPortfolioSlug(row) }))
}

export async function getPublicCaseStudy(
  slug: string,
  token: string | undefined,
  database: PublicPortfolioDatabase = defaultDatabase,
) {
  const candidates = (await database.portfolioEntry.findMany({
    where: {
      status: 'PUBLISHED',
      OR: [{ slug, visibility: { not: 'ANONYMOUS' } }, { visibility: 'ANONYMOUS' }],
    },
    select: { ...candidateSelect, shareToken: true },
  })) as Array<SlugCandidate & { shareToken: string }>
  const match = candidates.find((row) => publicPortfolioSlug(row) === slug)
  if (!match) throw new PortfolioServiceError('NOT_FOUND', 'Case study not found')
  if (match.visibility === 'PRIVATE' && !(token && safeEqual(token, match.shareToken))) {
    throw new PortfolioServiceError('NOT_FOUND', 'Case study not found')
  }
  const [row] = (await database.portfolioEntry.findMany({
    where: { id: match.id, status: 'PUBLISHED' },
    include: publicPortfolioInclude,
    take: 1,
  })) as PublicPortfolioRow[]
  if (!row) throw new PortfolioServiceError('NOT_FOUND', 'Case study not found')
  const next = await resolveNext(
    (row.caseStudy as PortfolioCaseStudy | null)?.next,
    row.id,
    database,
  )
  return {
    visibility: match.visibility,
    data: await serializePublicCaseStudy(row, next),
  }
}
