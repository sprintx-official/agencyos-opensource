import { api } from '@/shared/lib/api'

export interface ConsentDetails {
  clientId: string
  clientName: string
  scopes: string[]
}

export async function loadConsentDetails(ar: string): Promise<ConsentDetails> {
  const { data } = await api.get<{ data: ConsentDetails }>(
    `/oauth/consent/details?ar=${encodeURIComponent(ar)}`,
  )
  return data.data
}

export async function postConsentDecision(args: {
  ar: string
  approve: boolean
}): Promise<{ redirectTo: string }> {
  const { data } = await api.post<{ data: { redirectTo: string } }>('/oauth/consent/decision', args)
  return data.data
}
