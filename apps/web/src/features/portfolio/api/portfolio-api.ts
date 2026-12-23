import type {
  PortfolioAsset,
  PortfolioAssetRole,
  PortfolioCaseStudy,
  PortfolioEntryDetail,
  PortfolioStatus,
  PortfolioTerm,
  PortfolioVisibility,
} from '@agencyos/types'
import { api } from '@/shared/lib/api'

export interface PortfolioWriteInput {
  upworkPortfolioUrl: string | null
  fiverrPortfolioUrl: string | null
  liveUrl: string | null
  appStoreUrl: string | null
  playStoreUrl: string | null
  title: string
  slug: string
  summary: string
  challenge: string
  solution: string
  outcomes: string
  narrative: string
  claims: Array<{ claim: string; evidenceNote?: string }>
  termIds: string[]
  accountId: string | null
  projectId: string | null
  status: PortfolioStatus
  scheduledAt: string | null
}

export interface NamedOption {
  id: string
  name: string
  accountId?: string | null
}

export interface PortfolioListFilters {
  q?: string
  status?: PortfolioStatus
  termId?: string
}

export async function listPortfolio(filters: PortfolioListFilters) {
  const response = await api.get<{ data: PortfolioEntryDetail[] }>('/portfolio', {
    params: { ...filters, limit: 500 },
  })
  return response.data.data
}

export async function reorderPortfolio(ids: string[]) {
  await api.post('/portfolio/reorder', {
    entries: ids.map((id, displayOrder) => ({ id, displayOrder })),
  })
}

export async function setPortfolioFeatured(entry: PortfolioEntryDetail, featured: boolean) {
  const response = await api.patch<{ data: PortfolioEntryDetail }>(`/portfolio/${entry.id}`, {
    featured,
    expectedUpdatedAt: entry.updatedAt,
  })
  return response.data.data
}

export async function markCaseStudyCurrent(id: string) {
  const response = await api.post<{ data: PortfolioEntryDetail }>(
    `/portfolio/${id}/case-study/mark-current`,
  )
  return response.data.data
}

export async function getPortfolio(id: string) {
  const response = await api.get<{ data: PortfolioEntryDetail }>(`/portfolio/${id}`)
  return response.data.data
}

export async function createPortfolio(payload: PortfolioWriteInput) {
  const response = await api.post<{ data: PortfolioEntryDetail }>('/portfolio', payload)
  return response.data.data
}

export async function updatePortfolio(
  id: string,
  payload: PortfolioWriteInput & { expectedUpdatedAt: string },
) {
  const response = await api.patch<{ data: PortfolioEntryDetail }>(`/portfolio/${id}`, payload)
  return response.data.data
}

export async function publishPortfolio(id: string) {
  const response = await api.post<{ data: PortfolioEntryDetail }>(`/portfolio/${id}/publish`)
  return response.data.data
}

export async function archivePortfolio(id: string) {
  const response = await api.post<{ data: PortfolioEntryDetail }>(`/portfolio/${id}/archive`)
  return response.data.data
}

export async function listPortfolioTerms() {
  const response = await api.get<{ data: PortfolioTerm[] }>('/portfolio/terms')
  return response.data.data
}

export async function uploadPortfolioAsset(
  id: string,
  role: PortfolioAssetRole,
  file: File,
  altText: string,
) {
  const form = new FormData()
  form.append('file', file)
  if (altText.trim()) form.append('altText', altText.trim())
  const response = await api.post<{ data: { id: string } }>(`/portfolio/${id}/assets/${role}`, form)
  return response.data.data
}

export async function listPortfolioRelations() {
  const [accountsResponse, projectsResponse] = await Promise.all([
    api.get<{ data: NamedOption[] }>('/accounts/options'),
    api.get<{ data: NamedOption[] } | NamedOption[]>('/projects'),
  ])
  const projectBody = projectsResponse.data
  return {
    accounts: accountsResponse.data.data,
    projects: Array.isArray(projectBody) ? projectBody : projectBody.data,
  }
}

export interface PortfolioCaseStudyWriteInput {
  visibility: PortfolioVisibility
  anonymousName: string
  tagline: string
  accentColor: string | null
  heroBg: string | null
  caseStudy: PortfolioCaseStudy | null
}

export async function updatePortfolioCaseStudy(
  id: string,
  payload: PortfolioCaseStudyWriteInput & { expectedUpdatedAt: string },
) {
  const response = await api.patch<{ data: PortfolioEntryDetail }>(`/portfolio/${id}`, payload)
  return response.data.data
}

export async function updatePortfolioAssetAlt(id: string, assetId: string, altText: string) {
  const response = await api.patch<{ data: PortfolioAsset }>(
    `/portfolio/${id}/assets/item/${assetId}`,
    { altText },
  )
  return response.data.data
}

export async function deletePortfolioAsset(id: string, assetId: string) {
  await api.delete(`/portfolio/${id}/assets/item/${assetId}`)
}

export async function reorderPortfolioGallery(id: string, assetIds: string[]) {
  const response = await api.post<{ data: unknown }>(`/portfolio/${id}/gallery/reorder`, {
    assetIds,
  })
  return response.data.data
}

export async function rotatePortfolioShareToken(id: string) {
  const response = await api.post<{ data: { shareToken: string } }>(`/portfolio/${id}/share-token`)
  return response.data.data
}
