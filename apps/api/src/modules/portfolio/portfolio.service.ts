import { Prisma, type PortfolioTermKind } from '@prisma/client'
import type { z } from 'zod'
import type {
  createPortfolioEntrySchema,
  listPortfolioEntriesSchema,
  updatePortfolioEntrySchema,
} from '@agencyos/validation'
import { prisma } from '../../shared/lib/prisma'
import { requestWebsiteRebuild } from '../../shared/lib/website-rebuild'
import { serializePortfolioEntry, type InternalPortfolioRow } from './portfolio.serializer'

export type CreatePortfolioInput = z.infer<typeof createPortfolioEntrySchema>
export type UpdatePortfolioInput = z.infer<typeof updatePortfolioEntrySchema>
export type ListPortfolioInput = z.infer<typeof listPortfolioEntriesSchema>

export class PortfolioServiceError extends Error {
  constructor(
    public code: 'NOT_FOUND' | 'VALIDATION' | 'CONFLICT',
    message: string,
  ) {
    super(message)
  }
}

interface ProjectLookup {
  project: {
    findFirst(args: unknown): Promise<{ id: string; accountId: string } | null>
  }
}

export async function resolvePortfolioAccount(
  database: ProjectLookup,
  accountId: string | null,
  projectId: string | null,
): Promise<string | null> {
  if (!projectId) return accountId
  const project = await database.project.findFirst({
    where: { id: projectId, deletedAt: null },
    select: { id: true, accountId: true },
  })
  if (!project) throw new PortfolioServiceError('VALIDATION', 'Project not found')
  if (accountId && accountId !== project.accountId) {
    throw new PortfolioServiceError('VALIDATION', 'Project does not belong to selected account')
  }
  return project.accountId
}

interface PublishablePortfolio {
  title: string
  summary: string
  challenge: string
  solution: string
  outcomes: string
  terms: Array<{ term: { kind: string } }>
  assets: Array<{ role: string }>
  visibility?: string
  anonymousName?: string
}

export function assertPortfolioPublishable(entry: PublishablePortfolio): void {
  const requiredText = [entry.title, entry.summary, entry.challenge, entry.solution, entry.outcomes]
  if (requiredText.some((value) => value.trim().length === 0)) {
    throw new PortfolioServiceError('VALIDATION', 'Complete canonical text before publishing')
  }
  if (entry.terms.length === 0) {
    throw new PortfolioServiceError('VALIDATION', 'Add portfolio taxonomy before publishing')
  }
  const roles = new Set(entry.assets.map(({ role }) => role))
  if (!roles.has('COVER_IMAGE') || !roles.has('CASE_STUDY')) {
    throw new PortfolioServiceError('VALIDATION', 'Cover image and case study are required')
  }
  if (entry.visibility === 'ANONYMOUS' && !entry.anonymousName?.trim()) {
    throw new PortfolioServiceError('VALIDATION', 'Add an anonymous name before publishing')
  }
}

export const portfolioInclude = {
  account: { select: { id: true, name: true } },
  project: { select: { id: true, name: true } },
  claims: { orderBy: { position: 'asc' as const } },
  terms: {
    orderBy: { position: 'asc' as const },
    include: { term: true },
  },
  assets: {
    include: { attachment: true },
    orderBy: [{ role: 'asc' as const }, { position: 'asc' as const }],
  },
} satisfies Prisma.PortfolioEntryInclude

function caseStudyJson(value: CreatePortfolioInput['caseStudy'] | undefined) {
  if (value === undefined) return undefined
  return value === null ? Prisma.JsonNull : (value as Prisma.InputJsonValue)
}

function presentationData(input: CreatePortfolioInput | UpdatePortfolioInput) {
  return {
    visibility: input.visibility,
    anonymousName: input.anonymousName,
    tagline: input.tagline,
    accentColor: input.accentColor,
    heroBg: input.heroBg,
    caseStudy: caseStudyJson(input.caseStudy),
  }
}

function contentData(input: CreatePortfolioInput | UpdatePortfolioInput) {
  const data: Record<string, unknown> = {}
  for (const key of [
    'title',
    'slug',
    'summary',
    'challenge',
    'solution',
    'outcomes',
    'narrative',
  ]) {
    if (key in input && input[key as keyof typeof input] !== undefined) {
      data[key] = input[key as keyof typeof input]
    }
  }
  return data
}

export async function createPortfolioEntry(actorId: string, input: CreatePortfolioInput) {
  if (input.status === 'PUBLISHED') {
    throw new PortfolioServiceError('VALIDATION', 'Upload required assets before publishing')
  }
  const accountId = await resolvePortfolioAccount(prisma, input.accountId, input.projectId)
  const row = await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
    const last = await tx.portfolioEntry.aggregate({ _max: { displayOrder: true } })
    return tx.portfolioEntry.create({
      data: {
        displayOrder: (last._max.displayOrder ?? -1) + 1,
        title: input.title,
        slug: input.slug,
        summary: input.summary,
        challenge: input.challenge,
        solution: input.solution,
        outcomes: input.outcomes,
        narrative: input.narrative,
        ...presentationData(input),
        upworkPortfolioUrl: input.upworkPortfolioUrl,
        fiverrPortfolioUrl: input.fiverrPortfolioUrl,
        liveUrl: input.liveUrl,
        appStoreUrl: input.appStoreUrl,
        playStoreUrl: input.playStoreUrl,
        status: input.status,
        scheduledAt: input.scheduledAt ? new Date(input.scheduledAt) : null,
        accountId,
        projectId: input.projectId,
        createdById: actorId,
        updatedById: actorId,
        claims: {
          create: input.claims.map((claim, position) => ({ ...claim, position })),
        },
        terms: {
          create: input.termIds.map((termId, position) => ({ termId, position })),
        },
      },
      include: portfolioInclude,
    })
  })
  return serializePortfolioEntry(row as InternalPortfolioRow)
}

async function findPortfolioRow(id: string) {
  const entry = await prisma.portfolioEntry.findUnique({ where: { id }, include: portfolioInclude })
  if (!entry) throw new PortfolioServiceError('NOT_FOUND', 'Portfolio entry not found')
  return entry
}

export async function getPortfolioEntry(id: string) {
  return serializePortfolioEntry((await findPortfolioRow(id)) as InternalPortfolioRow)
}

export async function listPortfolioEntries(input: ListPortfolioInput) {
  const where: Prisma.PortfolioEntryWhereInput = {}
  if (input.status) where.status = input.status
  if (input.q) {
    where.OR = [
      { title: { contains: input.q, mode: 'insensitive' } },
      { summary: { contains: input.q, mode: 'insensitive' } },
    ]
  }
  if (input.termId) where.terms = { some: { termId: input.termId } }
  if (input.featured) where.featured = input.featured === 'true'
  const [data, total] = await Promise.all([
    prisma.portfolioEntry.findMany({
      where,
      include: portfolioInclude,
      orderBy: [{ displayOrder: 'asc' }, { updatedAt: 'desc' }],
      skip: (input.page - 1) * input.limit,
      take: input.limit,
    }),
    prisma.portfolioEntry.count({ where }),
  ])
  return {
    data: await Promise.all(data.map((row: InternalPortfolioRow) => serializePortfolioEntry(row))),
    meta: { page: input.page, limit: input.limit, total },
  }
}

export async function updatePortfolioEntry(
  actorId: string,
  id: string,
  input: UpdatePortfolioInput,
) {
  const current = await findPortfolioRow(id)
  const accountId = await resolvePortfolioAccount(
    prisma,
    input.accountId === undefined ? current.accountId : input.accountId,
    input.projectId === undefined ? current.projectId : input.projectId,
  )
  const content = contentData(input)
  const canonicalChanged = Object.entries(content).some(([key, value]) => current[key] !== value)
  await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
    const changed = await tx.portfolioEntry.updateMany({
      where: { id, updatedAt: new Date(input.expectedUpdatedAt) },
      data: {
        ...content,
        ...presentationData(input),
        upworkPortfolioUrl: input.upworkPortfolioUrl,
        fiverrPortfolioUrl: input.fiverrPortfolioUrl,
        liveUrl: input.liveUrl,
        appStoreUrl: input.appStoreUrl,
        playStoreUrl: input.playStoreUrl,
        featured: input.featured,
        accountId,
        projectId: input.projectId,
        status: input.status === 'PUBLISHED' ? undefined : input.status,
        scheduledAt:
          input.scheduledAt === undefined
            ? undefined
            : input.scheduledAt
              ? new Date(input.scheduledAt)
              : null,
        updatedById: actorId,
        ...(canonicalChanged ? { contentUpdatedAt: new Date() } : {}),
      },
    })
    if (changed.count === 0) {
      throw new PortfolioServiceError('CONFLICT', 'Portfolio entry changed. Reload and try again.')
    }
    if (input.claims) {
      await tx.portfolioClaim.deleteMany({ where: { portfolioId: id } })
      await tx.portfolioClaim.createMany({
        data: input.claims.map((claim, position) => ({
          portfolioId: id,
          claim: claim.claim,
          evidenceNote: claim.evidenceNote,
          position,
        })),
      })
    }
    if (input.termIds) {
      await tx.portfolioEntryTerm.deleteMany({ where: { portfolioId: id } })
      await tx.portfolioEntryTerm.createMany({
        data: input.termIds.map((termId, position) => ({ portfolioId: id, termId, position })),
      })
    }
    if (input.status === 'PUBLISHED') {
      const publishable = await tx.portfolioEntry.findUniqueOrThrow({
        where: { id },
        include: portfolioInclude,
      })
      assertPortfolioPublishable(publishable)
      await tx.portfolioEntry.update({
        where: { id },
        data: {
          status: 'PUBLISHED',
          publishedAt: new Date(),
          publishedById: actorId,
          scheduledAt: null,
        },
      })
    }
  })
  // Only rebuild when this edit actually changes what the public site shows.
  if (current.status === 'PUBLISHED' || input.status === 'PUBLISHED') {
    requestWebsiteRebuild(`portfolio:update:${id}`)
  }
  return getPortfolioEntry(id)
}

export async function publishPortfolioEntry(actorId: string, id: string) {
  const updated = await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
    const entry = await tx.portfolioEntry.findUnique({ where: { id }, include: portfolioInclude })
    if (!entry) throw new PortfolioServiceError('NOT_FOUND', 'Portfolio entry not found')
    assertPortfolioPublishable(entry)
    return tx.portfolioEntry.update({
      where: { id },
      data: {
        status: 'PUBLISHED',
        publishedAt: new Date(),
        publishedById: actorId,
        updatedById: actorId,
        scheduledAt: null,
      },
      include: portfolioInclude,
    })
  })
  requestWebsiteRebuild(`portfolio:publish:${id}`)
  return serializePortfolioEntry(updated as InternalPortfolioRow)
}

export async function archivePortfolioEntry(actorId: string, id: string) {
  const current = await findPortfolioRow(id)
  const updated = await prisma.portfolioEntry.update({
    where: { id },
    data: { status: 'ARCHIVED', scheduledAt: null, updatedById: actorId },
    include: portfolioInclude,
  })
  // Archiving a draft never reached the public site, so nothing to rebuild.
  if (current.status === 'PUBLISHED') {
    requestWebsiteRebuild(`portfolio:archive:${id}`)
  }
  return serializePortfolioEntry(updated as InternalPortfolioRow)
}

interface ReorderDatabase {
  $transaction(
    operation: (tx: {
      portfolioEntry: { update(args: unknown): Promise<unknown> }
    }) => Promise<void>,
  ): Promise<void>
}

export async function reorderPortfolioEntries(
  entries: Array<{ id: string; displayOrder: number }>,
  database: ReorderDatabase = prisma,
) {
  await database.$transaction(async (tx) => {
    await Promise.all(
      entries.map(({ id, displayOrder }) =>
        tx.portfolioEntry.update({ where: { id }, data: { displayOrder } }),
      ),
    )
  })
  // Display order drives the public listing order.
  requestWebsiteRebuild('portfolio:reorder')
  return { updated: entries.length }
}

export async function markCaseStudyCurrent(id: string) {
  const entry = await findPortfolioRow(id)
  const updated = await prisma.portfolioAsset.updateMany({
    where: { portfolioId: id, role: 'CASE_STUDY' },
    data: { syncedContentAt: entry.contentUpdatedAt },
  })
  if (updated.count === 0) {
    throw new PortfolioServiceError('VALIDATION', 'Upload a case study first')
  }
  return getPortfolioEntry(id)
}

export function normalizePortfolioTerm(name: string): string {
  return name.trim().toLocaleLowerCase()
}

export async function createPortfolioTerm(kind: PortfolioTermKind, name: string) {
  return prisma.portfolioTerm.create({
    data: { kind, name: name.trim(), normalizedName: normalizePortfolioTerm(name) },
  })
}

export async function listPortfolioTerms() {
  return prisma.portfolioTerm.findMany({ orderBy: [{ kind: 'asc' }, { name: 'asc' }] })
}
