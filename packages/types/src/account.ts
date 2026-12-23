export type AccountStatus =
  | 'PROSPECT'
  | 'INQUIRY'
  | 'CONTACTED'
  | 'ENGAGED'
  | 'ACTIVE'
  | 'INACTIVE'
  | 'CHURNED'
  | 'LOST'

export const LOST_REASONS = [
  'NO_REPLY',
  'LOW_BUDGET',
  'OUT_OF_SCOPE',
  'WENT_ELSEWHERE',
  'SCAM',
  'OTHER',
] as const

export type LostReason = (typeof LOST_REASONS)[number]

export const PLATFORMS = [
  'WHATSAPP',
  'SLACK',
  'EMAIL',
  'UPWORK',
  'FIVERR',
  'TEAMS',
  'TELEGRAM',
  'PROJECT_CHAT',
  'INTERNAL',
  'LINKEDIN',
  'WEBSITE',
  'DIRECT',
  'OTHER',
] as const

export type Platform = (typeof PLATFORMS)[number]

export type LeadDirection = 'INBOUND' | 'OUTBOUND'

export type LinkKind = 'linkedin' | 'website' | 'twitter' | 'portfolio' | 'email' | 'other'

export interface AccountLink {
  id?: string
  kind: LinkKind
  url: string
}

export type TouchKind = 'EMAIL' | 'CALL' | 'LINKEDIN_MSG' | 'MEETING' | 'NOTE'

export type StalenessBucket = 'fresh' | 'warm' | 'stale' | 'never'

export interface AccountActivityEntry {
  id: string
  action: string
  description: string
  metadata: Record<string, unknown>
  createdAt: string
  user: { id: string; firstName: string; lastName: string; avatarUrl?: string | null } | null
}

export interface AccountAssignmentInfo {
  id: string
  assignedAt: string
  user: {
    id: string
    firstName: string
    lastName: string
    email: string
    role: string
    avatarUrl?: string | null
  }
}

export interface Account {
  id: string
  name: string
  email: string | null
  phone: string | null
  status: AccountStatus
  platforms: Platform[]
  country: string | null
  source: string | null
  lastContactDate: string | null
  contactedAt: string | null
  lastTouchKind: TouchKind | null
  primaryContactHandles: { platform: string; handle: string }[]
  salesChannelId: string | null
  estimatedValue: number | null
  direction: LeadDirection | null
  nextStep: string | null
  nextStepDueAt: string | null
  links: AccountLink[] | null
  stalenessBucket?: StalenessBucket
  notes: string | null
  lostReason: LostReason | null
  lostNote: string | null
  excludedFromStats: boolean
  createdById: string
  createdBy?: {
    id: string
    firstName: string
    lastName: string
    email: string
    avatarUrl?: string | null
  }
  primaryOwnerId: string | null
  primaryOwner?: {
    id: string
    firstName: string
    lastName: string
    email: string
    role: string
    avatarUrl?: string | null
  } | null
  createdAt: string
  updatedAt: string
  tags?: AccountTagInfo[]
  contacts?: AccountContact[]
  primaryContact?: AccountContact | null
  assignments?: AccountAssignmentInfo[]
  stats?: {
    totalRevenue: number
    activeProjects: number
    totalMessages: number
    lastMessageAt?: string | null
  }
}

export interface AccountContact {
  id: string
  accountId: string
  name: string
  email: string | null
  phone: string | null
  role: string | null
  isPrimary: boolean
  platformIdentifiers: Record<string, string>
  createdAt: string
  updatedAt: string
}

export interface AccountTagInfo {
  id: string
  name: string
  color: string
}
