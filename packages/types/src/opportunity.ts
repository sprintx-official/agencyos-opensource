import type { LostReason, Platform } from './account'
import type { SalesChannelStatus, SalesChannelType } from './sales-channel'

export type { LostReason, Platform }

export type OpportunityStatus =
  | 'INBOX'
  | 'PURSUING'
  | 'APPLIED'
  | 'INTERVIEWING'
  | 'WON'
  | 'LOST'
  | 'SKIPPED'
  | 'ARCHIVED'
  | 'NEW'
  | 'IN_PROGRESS'

export type OpportunityType = 'JOB' | 'INBOUND_INQUIRY' | 'OUTBOUND_INQUIRY'

export const JOB_OPPORTUNITY_STATUSES = [
  'INBOX',
  'PURSUING',
  'APPLIED',
  'INTERVIEWING',
  'WON',
  'LOST',
  'SKIPPED',
  'ARCHIVED',
] as const satisfies readonly OpportunityStatus[]

export const INQUIRY_OPPORTUNITY_STATUSES = [
  'NEW',
  'IN_PROGRESS',
  'WON',
  'LOST',
] as const satisfies readonly OpportunityStatus[]

export function getOpportunityStatusesForType(type: OpportunityType): readonly OpportunityStatus[] {
  return type === 'JOB' ? JOB_OPPORTUNITY_STATUSES : INQUIRY_OPPORTUNITY_STATUSES
}

export function getDefaultOpportunityStatus(type: OpportunityType): OpportunityStatus {
  return type === 'JOB' ? 'PURSUING' : 'NEW'
}

export function isStatusAllowedForType(status: OpportunityStatus, type: OpportunityType): boolean {
  return getOpportunityStatusesForType(type).includes(status)
}

export interface OpportunityMetadata {
  upworkJobId?: string
  connectsRequired?: number
  experienceLevel?: string
  projectType?: string
  workload?: string
  jobStatus?: string
  frequency?: string
  languageRequirements?: string
  designTopic?: string
  clientCountry?: string
  clientRating?: number
  clientReviewsCount?: number
  clientJobsPosted?: number
  clientHireRate?: string
  clientTotalSpent?: string
  clientPastHires?: number
  clientPaymentVerified?: boolean
  clientMemberSince?: string
  clientType?: string
  clientIndustry?: string
  [key: string]: unknown
}

export interface OpportunityInfo {
  id: string
  title: string
  description: string
  type: OpportunityType
  status: OpportunityStatus
  platform: Platform | null
  sourceUrl: string | null
  postedAt: string | null
  budget: string | null
  budgetType: string | null
  budgetRaw: string | null
  duration: string | null
  deliveryDays: number | null
  category: string | null
  subcategory: string | null
  techStack: string[]
  responseCount: number | null
  references: string[]
  additionalInfo: string | null
  metadata: OpportunityMetadata | null
  accountContactId: string | null
  accountId: string | null
  conversationId: string | null
  sourceMessageId: string | null
  assignedToId: string | null
  salesChannelId: string | null
  lostReason: LostReason | null
  lostNote: string | null
  createdAt: string
  updatedAt: string
  accountContact?: { id: string; name: string } | null
  account?: { id: string; name: string } | null
  conversation?: { id: string; title: string | null } | null
  assignedTo?: { id: string; firstName: string; lastName: string; avatarUrl?: string | null } | null
  salesChannel?: {
    id: string
    name: string
    platform: Platform
    type: SalesChannelType
    status: SalesChannelStatus
  } | null
}

export interface OpportunityPage {
  data: OpportunityInfo[]
  pagination: {
    page: number
    limit: number
    total: number
    totalPages: number
  }
}
