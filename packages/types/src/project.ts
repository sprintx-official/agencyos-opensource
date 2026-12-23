export type ProjectStatus =
  | 'PENDING'
  | 'IN_PROGRESS'
  | 'REVIEW'
  | 'COMPLETED'
  | 'ON_HOLD'
  | 'CANCELLED'

export type ProjectMemberRole = 'LEAD_BUILDER' | 'SUPPORTING_BUILDER' | 'BD' | 'OBSERVER' | 'CLIENT'

export type DeliverableStatus =
  | 'PENDING'
  | 'IN_PROGRESS'
  | 'IN_REVIEW'
  | 'COMPLETED'
  | 'ON_HOLD'
  | 'CANCELLED'

export type BillingType = 'FIXED' | 'HOURLY'

export interface Project {
  id: string
  name: string
  accountId: string
  status: ProjectStatus
  description: string | null
  avatarUrl?: string | null
  canChangePhoto?: boolean
  createdById: string
  createdAt: string
  updatedAt: string
  deletedAt: string | null
  account?: { id: string; name: string }
  members?: ProjectMemberInfo[]
  deliverables?: DeliverableInfo[]
  totalTrackedHours?: number
}

export type ChatMemberAccess = 'member' | 'owner' | 'creator' | 'account'

export interface ProjectMemberInfo {
  id: string
  projectId: string
  userId: string
  role: ProjectMemberRole
  assignedAt: string
  assignedById: string
  user?: {
    id: string
    firstName: string
    lastName: string
    email: string
    avatarUrl?: string | null
  }
}

export type DeliverableOrderType = 'NEW' | 'REPEAT' | 'RETAINER'

export interface DeliverableInfo {
  id: string
  projectId: string
  name: string
  description: string | null
  status: DeliverableStatus
  billingType: BillingType
  orderType: DeliverableOrderType
  budget: string | null
  tip: string | null
  hourlyRate: string | null
  budgetHours: string | null
  salesChannelId: string | null
  platformOrderId: string | null
  startDate: string | null
  endDate: string | null
  realDeadline: string | null
  internalDeadline: string | null
  orderAcceptedOn: string | null
  actualDeliveredOn: string | null
  bookingMonth: string | null
  order: number
  revisionCount: number
  clientRating: number | null
  clientRatingUnavailable: boolean
  completedAt: string | null
  assignedToId: string | null
  createdAt: string
  updatedAt: string
  deletedAt: string | null
  trackedTaskHours?: number
}

export interface DeliverableListRow extends DeliverableInfo {
  trackedTaskHours: number
  project: { id: string; name: string }
  account: { id: string; name: string } | null
  assignedTo: { id: string; firstName: string; lastName: string; avatarUrl: string | null } | null
  salesChannel: { id: string; name: string } | null
}

export interface DeliveryLogInfo {
  id: string
  deliverableId: string
  deliveredById: string
  notes: string | null
  deliveredAt: string
  deliveredBy: { id: string; firstName: string; lastName: string; avatarUrl?: string | null }
}

export interface DeliverableDetailInfo extends DeliverableInfo {
  assignedTo: {
    id: string
    firstName: string
    lastName: string
    email: string
    avatarUrl?: string | null
  } | null
  salesChannel: { id: string; name: string; platform: string } | null
  deliveryLogs: DeliveryLogInfo[]
  timeEntries: Array<{
    id: string
    date: string
    hours: number
    description: string | null
    user: { id: string; firstName: string; lastName: string; avatarUrl?: string | null }
  }>
}
