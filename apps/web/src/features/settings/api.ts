import { api } from '@/shared/lib/api'
import type {
  PatScope,
  PersonalAccessTokenSummary,
  PersonalAccessTokenCreatedResponse,
} from '@agencyos/types'

export interface CreatePatPayload {
  name: string
  scopes: PatScope[]
  expiresAt: string | null
}

export async function listPats(): Promise<PersonalAccessTokenSummary[]> {
  const { data } = await api.get<{ data: PersonalAccessTokenSummary[] }>('/personal-access-tokens')
  return data.data
}

export async function createPat(
  payload: CreatePatPayload,
): Promise<PersonalAccessTokenCreatedResponse> {
  const { data } = await api.post<{ data: PersonalAccessTokenCreatedResponse }>(
    '/personal-access-tokens',
    payload,
  )
  return data.data
}

export async function revokePat(id: string): Promise<void> {
  await api.delete(`/personal-access-tokens/${id}`)
}

interface PatActivityEntry {
  id: string
  tool: string
  ok: boolean
  errorCode: string | null
  durationMs: number
  createdAt: string
}

export async function listPatActivity(patId: string): Promise<PatActivityEntry[]> {
  const { data } = await api.get<{ data: PatActivityEntry[] }>(
    `/personal-access-tokens/${patId}/activity?limit=50`,
  )
  return data.data
}
