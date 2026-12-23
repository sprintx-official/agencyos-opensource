import type { DeliverableInfo } from '@agencyos/types'

interface SalesChannelRef {
  id: string
  name: string
  platform: string
}

export type DeliverableWithRefs = DeliverableInfo & {
  salesChannel?: SalesChannelRef | null
  assignedTo?: {
    id: string
    firstName: string
    lastName: string
    avatarUrl?: string | null
  } | null
}
