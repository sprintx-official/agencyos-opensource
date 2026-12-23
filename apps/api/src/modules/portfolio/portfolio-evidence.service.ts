import { prisma } from '../../shared/lib/prisma'
import { agencyOsEntityUrl } from '../mcp/lib/app-url'
import { paragraphChunk } from '../mcp/lib/chunking'
import { presignAttachmentUrl } from '../mcp/lib/attachment-presign'
import { portfolioPublicLinks, type PublicLinkFields } from './portfolio-public-links'

interface EvidenceTermRow {
  term: { kind: string; name: string }
}

interface SearchEvidenceRow extends PublicLinkFields {
  id: string
  title: string
  summary: string
  outcomes: string
  publishedAt: Date | null
  upworkPortfolioUrl: string | null
  terms: EvidenceTermRow[]
}

function upworkPortfolioFields(url: string | null) {
  let projectId: string | null
  try {
    projectId = url ? new URL(url).searchParams.get('p') : null
  } catch {
    projectId = null
  }
  return { upworkPortfolioUrl: url, upworkPortfolioProjectId: projectId }
}

interface DetailEvidenceRow extends SearchEvidenceRow {
  challenge: string
  solution: string
  narrative: string
  claims: Array<{ claim: string; evidenceNote: string | null }>
  assets: Array<{
    attachment: { fileName: string; mimeType: string; storageKey: string }
  }>
}

export async function searchPublishedPortfolio(input: { query: string; limit: number }) {
  const query = input.query.trim()
  const where = {
    status: 'PUBLISHED' as const,
    ...(query
      ? {
          OR: [
            { title: { contains: query, mode: 'insensitive' as const } },
            { summary: { contains: query, mode: 'insensitive' as const } },
            { challenge: { contains: query, mode: 'insensitive' as const } },
            { solution: { contains: query, mode: 'insensitive' as const } },
            { outcomes: { contains: query, mode: 'insensitive' as const } },
            {
              terms: {
                some: { term: { name: { contains: query, mode: 'insensitive' as const } } },
              },
            },
          ],
        }
      : {}),
  }
  const [rows, totalCount] = await Promise.all([
    prisma.portfolioEntry.findMany({
      where,
      take: input.limit,
      orderBy: [{ displayOrder: 'asc' }, { publishedAt: 'desc' }],
      include: {
        terms: { orderBy: { position: 'asc' }, include: { term: true } },
      },
    }),
    prisma.portfolioEntry.count({ where }),
  ])
  return {
    data: (rows as SearchEvidenceRow[]).map((row) => ({
      id: row.id,
      appUrl: agencyOsEntityUrl({ type: 'portfolio', id: row.id }),
      title: row.title,
      summary: row.summary,
      outcomes: row.outcomes,
      terms: row.terms.map(({ term }: EvidenceTermRow) => ({ kind: term.kind, name: term.name })),
      publishedAt: row.publishedAt?.toISOString() ?? null,
      ...upworkPortfolioFields(row.upworkPortfolioUrl),
      links: portfolioPublicLinks(row),
    })),
    totalCount,
    hasMore: totalCount > rows.length,
  }
}

function evidenceText(entry: {
  summary: string
  challenge: string
  solution: string
  outcomes: string
  narrative: string
  claims: Array<{ claim: string; evidenceNote: string | null }>
}) {
  const sections = [
    `## Summary\n${entry.summary}`,
    `## Challenge\n${entry.challenge}`,
    `## Solution\n${entry.solution}`,
    `## Outcomes\n${entry.outcomes}`,
  ]
  if (entry.narrative.trim()) sections.push(`## Additional narrative\n${entry.narrative}`)
  if (entry.claims.length) {
    sections.push(`## Verified claims\n${entry.claims.map(({ claim }) => `- ${claim}`).join('\n')}`)
  }
  return sections.join('\n\n')
}

export async function getPublishedPortfolioEvidence(id: string, chunk: number) {
  const entry = await prisma.portfolioEntry.findFirst({
    where: { id, status: 'PUBLISHED' },
    include: {
      claims: { orderBy: { position: 'asc' } },
      terms: { orderBy: { position: 'asc' }, include: { term: true } },
      assets: { where: { role: 'CASE_STUDY' }, include: { attachment: true } },
    },
  })
  if (!entry) return null
  const evidence = entry as DetailEvidenceRow
  const content = evidenceText(evidence)
  const chunks = paragraphChunk(content)
  if (chunk > Math.max(chunks.length, 1))
    return { outOfRange: true as const, totalChunks: chunks.length }
  const text = chunks[chunk - 1] ?? ''
  const start = chunks.slice(0, chunk - 1).reduce((total, value) => total + value.length, 0)
  const caseStudy = evidence.assets[0]
  return {
    outOfRange: false as const,
    portfolio: {
      id: evidence.id,
      appUrl: agencyOsEntityUrl({ type: 'portfolio', id: evidence.id }),
      title: evidence.title,
      terms: evidence.terms.map(({ term }: EvidenceTermRow) => ({
        kind: term.kind,
        name: term.name,
      })),
      publishedAt: evidence.publishedAt?.toISOString() ?? null,
      ...upworkPortfolioFields(evidence.upworkPortfolioUrl),
      caseStudy: caseStudy
        ? {
            fileName: caseStudy.attachment.fileName,
            mimeType: caseStudy.attachment.mimeType,
            url: await presignAttachmentUrl(
              caseStudy.attachment.storageKey,
              caseStudy.attachment.fileName,
              caseStudy.attachment.mimeType,
            ),
          }
        : null,
    },
    chunk,
    totalChunks: chunks.length,
    hasMore: chunk < chunks.length,
    content: text,
    charRange: [start, start + text.length] as [number, number],
  }
}
