import { useQuery } from '@tanstack/react-query'
import { api } from '@/shared/lib/api'
import type { Platform, SalesChannelType } from '@agencyos/types'

interface OpportunitySalesChannelOption {
  id: string
  name: string
  platform: Platform
  type: SalesChannelType
}

interface SalesChannelsResponse {
  data: Array<{
    id: string
    name: string
    platform: Platform
    type: SalesChannelType
  }>
}

export function useSalesChannels(opts?: { platform?: Platform | null }) {
  const platform = opts?.platform ?? null
  return useQuery<OpportunitySalesChannelOption[]>({
    queryKey: ['opportunity-sales-channels', { status: 'ACTIVE', platform }],
    queryFn: async () => {
      const params: Record<string, string> = { status: 'ACTIVE' }
      if (platform) params.platform = platform
      const res = await api.get<SalesChannelsResponse>('/sales-channels', { params })
      return res.data.data.map((c) => ({
        id: c.id,
        name: c.name,
        platform: c.platform,
        type: c.type,
      }))
    },
    staleTime: 5 * 60 * 1000,
  })
}
