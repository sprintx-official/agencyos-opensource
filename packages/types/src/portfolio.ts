import type { PortfolioCaseStudy, PortfolioVisibility } from './portfolio-case-study'

export type PortfolioStatus = 'DRAFT' | 'SCHEDULED' | 'PUBLISHED' | 'ARCHIVED'

export type PortfolioTermKind =
  | 'TAG'
  | 'CATEGORY'
  | 'PORTFOLIO_CATEGORY'
  | 'SERVICE'
  | 'TECHNOLOGY'
  | 'INDUSTRY'

export type PortfolioAssetRole =
  | 'COVER_IMAGE'
  | 'DARK_LOGO'
  | 'LIGHT_LOGO'
  | 'CASE_STUDY'
  | 'HERO_IMAGE'
  | 'GALLERY'
  | 'FEATURE'
  | 'UI_KIT'
  | 'QUOTE_PHOTO'

export interface PortfolioClaim {
  id: string
  claim: string
  evidenceNote: string | null
  position: number
}

export interface PortfolioTerm {
  id: string
  kind: PortfolioTermKind
  name: string
  position?: number
}

export interface PortfolioAsset {
  id: string
  role: PortfolioAssetRole
  fileName: string
  fileSize: number
  mimeType: string
  url: string
  altText: string | null
  position: number
  uploadedAt: string
  syncedContentAt: string | null
}

export interface PortfolioEntryListItem {
  id: string
  title: string
  slug: string
  summary: string
  status: PortfolioStatus
  visibility: PortfolioVisibility
  anonymousName: string
  displayOrder: number
  featured: boolean
  scheduledAt: string | null
  publishedAt: string | null
  updatedAt: string
  contentUpdatedAt: string
  account: { id: string; name: string } | null
  project: { id: string; name: string } | null
  terms: PortfolioTerm[]
  assets: PortfolioAsset[]
  caseStudyOutdated: boolean
}

export interface PortfolioEntryDetail extends PortfolioEntryListItem {
  upworkPortfolioUrl: string | null
  fiverrPortfolioUrl: string | null
  liveUrl: string | null
  appStoreUrl: string | null
  playStoreUrl: string | null
  challenge: string
  solution: string
  outcomes: string
  narrative: string
  tagline: string
  accentColor: string | null
  heroBg: string | null
  caseStudy: PortfolioCaseStudy | null
  shareToken: string
  claims: PortfolioClaim[]
  createdAt: string
}

export interface PublicPortfolioRelation {
  id: string
  createdAt: string
  updatedAt: string
}

export interface PublicPortfolioTag extends PublicPortfolioRelation {
  name: string
}

export interface PublicPortfolioCategory extends PublicPortfolioRelation {
  category: string
}

export interface PublicPortfolioCategoryType extends PublicPortfolioRelation {
  title: string
}

export interface PublicPortfolioItem {
  id: string
  slug: string
  visibility: PortfolioVisibility
  title: string
  tagline: string
  accentColor: string | null
  heroBg: string | null
  featured: boolean
  hasCaseStudy: boolean
  hero: { url: string; alt?: string } | null
  shareToken?: string
  description: string
  tags: PublicPortfolioTag[]
  category: PublicPortfolioCategory[]
  portfolioCategory: PublicPortfolioCategoryType[]
  portfolio: { url: string } | null
  image: { url: string; alt?: string } | null
  darkLogo: { url: string; alt?: string } | null
  lightLogo: { url: string; alt?: string } | null
  createdAt: string
  updatedAt: string
  publishedAt?: string
}
