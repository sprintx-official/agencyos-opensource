export type PortfolioVisibility = 'PUBLIC' | 'ANONYMOUS' | 'PRIVATE'

/** Structured case-study sections, mirroring the website's case-study theme. */
export interface PortfolioCaseStudy {
  sector: string
  kind: string
  services: string[]
  about: { intro: string; parts: Array<{ title: string; body: string }> }
  problem: Array<{ title: string; body: string }>
  solution: Array<{ title: string; lead: string; points: string[] }>
  results: Array<{ audience: string; points: Array<{ title: string; body: string }> }>
  challenges: Array<{ challenge: string; fix: string }>
  stack: Array<{ group: string; items: string[] }>
  process: Array<{ step: string; items: string[] }>
  design?: {
    font: string
    fontNote: string
    palette: Array<{ name: string; hex: string }>
    paletteNote: string
  }
  quote?: { text: string; name: string; role: string; photoAssetId?: string }
  /** Portfolio entry ids (Agency OS uuids) to suggest as further reading. */
  next?: string[]
}

export interface PublicPortfolioImage {
  url: string
  alt: string
}

/** Full public case study, returned by GET /public/portfolio/:slug. */
export interface PublicPortfolioCaseStudy {
  id: string
  slug: string
  visibility: PortfolioVisibility
  title: string
  description: string
  tagline: string
  accentColor: string | null
  heroBg: string | null
  portfolioCategory: Array<{ title: string }>
  caseStudy: PortfolioCaseStudy | null
  assets: {
    cover: PublicPortfolioImage | null
    hero: PublicPortfolioImage | null
    feature: PublicPortfolioImage | null
    uiKit: PublicPortfolioImage | null
    quotePhoto: PublicPortfolioImage | null
    gallery: PublicPortfolioImage[]
    darkLogo: PublicPortfolioImage | null
    lightLogo: PublicPortfolioImage | null
    pdf: { url: string } | null
  }
  next: Array<{ id: string; slug: string }>
  updatedAt: string
  publishedAt?: string
}
