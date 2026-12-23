import type {
  PortfolioCaseStudy,
  PortfolioEntryDetail,
  PortfolioStatus,
  PortfolioVisibility,
} from '@agencyos/types'
import { getPresignedUrl } from '../../shared/lib/storage'

export interface PublicTermRow {
  position: number
  term: {
    id: string
    kind: string
    name: string
    createdAt: Date
    updatedAt: Date
  }
}

export interface PublicAssetRow {
  id?: string
  role: string
  position?: number
  altText: string | null
  attachment: {
    storageKey: string
    mimeType: string
  }
}

export interface PublicPortfolioRow {
  id: string
  sourceCmsId: string | null
  title: string
  slug?: string
  summary: string
  visibility?: string
  anonymousName?: string
  tagline?: string
  accentColor?: string | null
  heroBg?: string | null
  featured?: boolean
  caseStudy?: unknown
  shareToken?: string
  account?: { name: string } | null
  createdAt: Date
  updatedAt: Date
  publishedAt: Date | null
  accountId?: string | null
  projectId?: string | null
  terms: PublicTermRow[]
  assets: PublicAssetRow[]
}

export interface InternalPortfolioRow extends PublicPortfolioRow {
  visibility: string
  anonymousName: string
  tagline: string
  accentColor: string | null
  heroBg: string | null
  caseStudy: unknown
  shareToken: string
  upworkPortfolioUrl: string | null
  fiverrPortfolioUrl: string | null
  liveUrl: string | null
  appStoreUrl: string | null
  playStoreUrl: string | null
  slug: string
  challenge: string
  solution: string
  outcomes: string
  narrative: string
  status: string
  displayOrder: number
  featured: boolean
  scheduledAt: Date | null
  contentUpdatedAt: Date
  account: { id: string; name: string } | null
  project: { id: string; name: string } | null
  claims: Array<{
    id: string
    claim: string
    evidenceNote: string | null
    position: number
  }>
  assets: Array<
    PublicAssetRow & {
      id: string
      position: number
      syncedContentAt: Date | null
      createdAt: Date
      attachment: PublicAssetRow['attachment'] & {
        fileName: string
        fileSize: number
        createdAt: Date
      }
    }
  >
}

export async function serializePortfolioEntry(
  row: InternalPortfolioRow,
): Promise<PortfolioEntryDetail> {
  const assets = await Promise.all(
    row.assets.map(async (asset) => ({
      id: asset.id,
      role: asset.role as PortfolioEntryDetail['assets'][number]['role'],
      fileName: asset.attachment.fileName,
      fileSize: asset.attachment.fileSize,
      mimeType: asset.attachment.mimeType,
      url: await getPresignedUrl(asset.attachment.storageKey, asset.attachment.mimeType),
      altText: asset.altText,
      position: asset.position,
      uploadedAt: asset.createdAt.toISOString(),
      syncedContentAt: asset.syncedContentAt?.toISOString() ?? null,
    })),
  )
  const caseStudy = row.assets.find(({ role }) => role === 'CASE_STUDY')

  return {
    id: row.id,
    title: row.title,
    slug: row.slug,
    summary: row.summary,
    challenge: row.challenge,
    solution: row.solution,
    outcomes: row.outcomes,
    narrative: row.narrative,
    visibility: row.visibility as PortfolioVisibility,
    anonymousName: row.anonymousName,
    tagline: row.tagline,
    accentColor: row.accentColor,
    heroBg: row.heroBg,
    caseStudy: (row.caseStudy ?? null) as PortfolioCaseStudy | null,
    shareToken: row.shareToken,
    upworkPortfolioUrl: row.upworkPortfolioUrl,
    fiverrPortfolioUrl: row.fiverrPortfolioUrl,
    liveUrl: row.liveUrl,
    appStoreUrl: row.appStoreUrl,
    playStoreUrl: row.playStoreUrl,
    status: row.status as PortfolioStatus,
    displayOrder: row.displayOrder,
    featured: row.featured,
    scheduledAt: row.scheduledAt?.toISOString() ?? null,
    publishedAt: row.publishedAt?.toISOString() ?? null,
    account: row.account,
    project: row.project,
    terms: row.terms.map(({ position, term }) => ({
      id: term.id,
      kind: term.kind as PortfolioEntryDetail['terms'][number]['kind'],
      name: term.name,
      position,
    })),
    assets,
    caseStudyOutdated: Boolean(
      caseStudy?.syncedContentAt && caseStudy.syncedContentAt < row.contentUpdatedAt,
    ),
    contentUpdatedAt: row.contentUpdatedAt.toISOString(),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    claims: row.claims.map((claim) => ({ ...claim })),
  }
}
