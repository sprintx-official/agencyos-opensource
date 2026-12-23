import type {
  PortfolioCaseStudy,
  PortfolioVisibility,
  PublicPortfolioCaseStudy,
  PublicPortfolioImage,
  PublicPortfolioItem,
} from '@agencyos/types'
import { getPresignedUrl } from '../../shared/lib/storage'
import {
  anonymousDisplayName,
  createRedactor,
  publicPortfolioSlug,
  redactDeep,
  redactionTerms,
} from './portfolio-redaction'
import type { PublicAssetRow, PublicPortfolioRow, PublicTermRow } from './portfolio.serializer'

type Presign = (storageKey: string, mimeType: string) => Promise<string>

export interface PublicSerializeOptions {
  includeShareToken?: boolean
  presign?: Presign
}

function visibilityOf(row: PublicPortfolioRow): PortfolioVisibility {
  const value = row.visibility ?? 'PUBLIC'
  return value === 'ANONYMOUS' || value === 'PRIVATE' ? value : 'PUBLIC'
}

function identity(row: PublicPortfolioRow) {
  const visibility = visibilityOf(row)
  const anonymous = visibility === 'ANONYMOUS'
  const redact = anonymous
    ? createRedactor(
        redactionTerms(row.title, row.account?.name),
        anonymousDisplayName(row.anonymousName ?? ''),
      )
    : (value: string) => value
  return {
    visibility,
    anonymous,
    redact,
    title: anonymous ? anonymousDisplayName(row.anonymousName ?? '') : row.title,
    slug: publicPortfolioSlug({
      id: row.id,
      slug: row.slug ?? '',
      visibility,
      anonymousName: row.anonymousName ?? '',
    }),
  }
}

function sortedAssets(row: PublicPortfolioRow, role: string): PublicAssetRow[] {
  return row.assets
    .filter((asset) => asset.role === role)
    .sort((a, b) => (a.position ?? 0) - (b.position ?? 0))
}

async function image(
  asset: PublicAssetRow | undefined,
  redact: (value: string) => string,
  presign: Presign,
): Promise<PublicPortfolioImage | null> {
  if (!asset) return null
  const url = await presign(asset.attachment.storageKey, asset.attachment.mimeType)
  return { url, alt: redact(asset.altText ?? '') }
}

async function optionalAlt(
  asset: PublicAssetRow | undefined,
  redact: (value: string) => string,
  presign: Presign,
) {
  const value = await image(asset, redact, presign)
  if (!value) return null
  return value.alt ? value : { url: value.url }
}

export async function serializePublicPortfolio(
  row: PublicPortfolioRow,
  options: PublicSerializeOptions = {},
): Promise<PublicPortfolioItem> {
  const presign = options.presign ?? getPresignedUrl
  const { visibility, anonymous, redact, title, slug } = identity(row)
  const terms = [...row.terms].sort((a, b) => a.position - b.position)
  const relation = (term: PublicTermRow) => ({
    id: term.term.id,
    createdAt: term.term.createdAt.toISOString(),
    updatedAt: term.term.updatedAt.toISOString(),
  })
  const first = (role: string) => sortedAssets(row, role)[0]
  const [portfolio, cover, darkLogo, lightLogo, hero] = await Promise.all([
    anonymous ? null : optionalAlt(first('CASE_STUDY'), redact, presign),
    optionalAlt(first('COVER_IMAGE'), redact, presign),
    anonymous ? null : optionalAlt(first('DARK_LOGO'), redact, presign),
    anonymous ? null : optionalAlt(first('LIGHT_LOGO'), redact, presign),
    optionalAlt(first('HERO_IMAGE'), redact, presign),
  ])

  return {
    id: row.sourceCmsId ?? row.id,
    slug,
    visibility,
    title,
    description: redact(row.summary),
    tagline: redact(row.tagline ?? ''),
    accentColor: row.accentColor ?? null,
    heroBg: row.heroBg ?? null,
    featured: row.featured ?? false,
    hasCaseStudy: row.caseStudy !== null && row.caseStudy !== undefined,
    hero,
    ...(options.includeShareToken && visibility === 'PRIVATE' && row.shareToken
      ? { shareToken: row.shareToken }
      : {}),
    tags: terms
      .filter(({ term }) => term.kind === 'TAG')
      .map((term) => ({ ...relation(term), name: redact(term.term.name) })),
    category: terms
      .filter(({ term }) => term.kind === 'CATEGORY')
      .map((term) => ({ ...relation(term), category: redact(term.term.name) })),
    portfolioCategory: terms
      .filter(({ term }) => term.kind === 'PORTFOLIO_CATEGORY')
      .map((term) => ({ ...relation(term), title: redact(term.term.name) })),
    portfolio: portfolio ? { url: portfolio.url } : null,
    image: cover,
    darkLogo,
    lightLogo,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    ...(row.publishedAt ? { publishedAt: row.publishedAt.toISOString() } : {}),
  }
}

function publicCaseStudyBody(
  value: unknown,
  anonymous: boolean,
  redact: (text: string) => string,
): PortfolioCaseStudy | null {
  if (!value || typeof value !== 'object') return null
  const { next: _next, quote, ...rest } = value as PortfolioCaseStudy
  const body: PortfolioCaseStudy = redactDeep(rest as PortfolioCaseStudy, redact)
  if (quote) {
    const { photoAssetId: _photo, ...publicQuote } = quote
    body.quote = anonymous ? { text: redact(quote.text), name: '', role: '' } : { ...publicQuote }
  }
  return body
}

export async function serializePublicCaseStudy(
  row: PublicPortfolioRow,
  next: Array<{ id: string; slug: string }>,
  presign: Presign = getPresignedUrl,
): Promise<PublicPortfolioCaseStudy> {
  const { visibility, anonymous, redact, title, slug } = identity(row)
  const first = (role: string) => sortedAssets(row, role)[0]
  const caseStudy = publicCaseStudyBody(row.caseStudy, anonymous, redact)
  const quoteAssetId = (row.caseStudy as PortfolioCaseStudy | null | undefined)?.quote?.photoAssetId
  const quoteAsset = quoteAssetId
    ? row.assets.find((asset) => asset.id === quoteAssetId)
    : first('QUOTE_PHOTO')
  const [cover, hero, feature, uiKit, quotePhoto, darkLogo, lightLogo, pdf, gallery] =
    await Promise.all([
      image(first('COVER_IMAGE'), redact, presign),
      image(first('HERO_IMAGE'), redact, presign),
      image(first('FEATURE'), redact, presign),
      image(first('UI_KIT'), redact, presign),
      anonymous ? null : image(quoteAsset, redact, presign),
      anonymous ? null : image(first('DARK_LOGO'), redact, presign),
      anonymous ? null : image(first('LIGHT_LOGO'), redact, presign),
      anonymous ? null : image(first('CASE_STUDY'), redact, presign),
      Promise.all(sortedAssets(row, 'GALLERY').map((asset) => image(asset, redact, presign))),
    ])

  return {
    id: row.sourceCmsId ?? row.id,
    slug,
    visibility,
    title,
    description: redact(row.summary),
    tagline: redact(row.tagline ?? ''),
    accentColor: row.accentColor ?? null,
    heroBg: row.heroBg ?? null,
    portfolioCategory: [...row.terms]
      .sort((a, b) => a.position - b.position)
      .filter(({ term }) => term.kind === 'PORTFOLIO_CATEGORY')
      .map(({ term }) => ({ title: redact(term.name) })),
    caseStudy,
    assets: {
      cover,
      hero,
      feature,
      uiKit,
      quotePhoto,
      gallery: gallery.filter((item): item is PublicPortfolioImage => item !== null),
      darkLogo,
      lightLogo,
      pdf: pdf ? { url: pdf.url } : null,
    },
    next,
    updatedAt: row.updatedAt.toISOString(),
    ...(row.publishedAt ? { publishedAt: row.publishedAt.toISOString() } : {}),
  }
}
