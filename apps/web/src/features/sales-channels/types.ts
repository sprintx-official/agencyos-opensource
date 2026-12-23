export type SalesChannelType = 'GIG' | 'PROFILE' | 'LANDING_PAGE' | 'AD_CAMPAIGN' | 'OTHER'
export type SalesChannelStatus = 'ACTIVE' | 'PAUSED' | 'ARCHIVED'

export type { UserInfo } from '@agencyos/types'

export const channelTypeBadge: Record<
  SalesChannelType,
  { bg: string; text: string; label: string }
> = {
  GIG: { bg: 'bg-tag-blue', text: 'text-tag-blue-text', label: 'Gig' },
  PROFILE: { bg: 'bg-tag-purple', text: 'text-tag-purple-text', label: 'Profile' },
  LANDING_PAGE: { bg: 'bg-tag-amber', text: 'text-tag-amber-text', label: 'Landing Page' },
  AD_CAMPAIGN: { bg: 'bg-orange-50', text: 'text-orange-600', label: 'Ad Campaign' },
  OTHER: { bg: 'bg-gray-100', text: 'text-gray-500', label: 'Other' },
}

export const channelStatusBadge: Record<
  SalesChannelStatus,
  { bg: string; text: string; label: string }
> = {
  ACTIVE: { bg: 'bg-tag-green', text: 'text-tag-green-text', label: 'Active' },
  PAUSED: { bg: 'bg-tag-amber', text: 'text-tag-amber-text', label: 'Paused' },
  ARCHIVED: { bg: 'bg-gray-100', text: 'text-gray-500', label: 'Archived' },
}

export const PLATFORMS = [
  'FIVERR',
  'UPWORK',
  'LINKEDIN',
  'WEBSITE',
  'EMAIL',
  'SLACK',
  'WHATSAPP',
  'TELEGRAM',
  'OTHER',
]

export const CHANNEL_TYPES: SalesChannelType[] = [
  'GIG',
  'PROFILE',
  'LANDING_PAGE',
  'AD_CAMPAIGN',
  'OTHER',
]
export const CHANNEL_STATUSES: SalesChannelStatus[] = ['ACTIVE', 'PAUSED', 'ARCHIVED']
