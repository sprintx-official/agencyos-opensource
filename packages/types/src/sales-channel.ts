export type SalesChannelType = 'GIG' | 'PROFILE' | 'LANDING_PAGE' | 'AD_CAMPAIGN' | 'OTHER'
export type SalesChannelStatus = 'ACTIVE' | 'PAUSED' | 'ARCHIVED'

export interface SalesChannel {
  id: string
  name: string
  type: SalesChannelType
  platform: string
  url: string | null
  status: SalesChannelStatus
  isPromoted: boolean
  imageUrl: string | null
  ownerId: string | null
  createdAt: string
  updatedAt: string
  deletedAt: string | null
  owner?: { id: string; firstName: string; lastName: string } | null
}

export interface ChannelAnalytics {
  id: string
  channelId: string
  date: string
  impressions: number | null
  clicks: number | null
  conversions: number | null
  spend: string | null
  metadata: Record<string, unknown> | null
  createdById: string
  createdAt: string
  updatedAt: string
  createdBy?: { id: string; firstName: string; lastName: string }
}
