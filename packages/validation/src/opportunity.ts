import { z } from 'zod'
import {
  isStatusAllowedForType,
  LOST_REASONS,
  PLATFORMS,
  type OpportunityStatus,
  type OpportunityType,
} from '@agencyos/types'

const opportunityStatusEnum = z.enum([
  'INBOX',
  'PURSUING',
  'APPLIED',
  'INTERVIEWING',
  'WON',
  'LOST',
  'SKIPPED',
  'ARCHIVED',
  'NEW',
  'IN_PROGRESS',
])

const opportunityTypeEnum = z.enum(['JOB', 'INBOUND_INQUIRY', 'OUTBOUND_INQUIRY'])

const lostReasonEnum = z.enum(LOST_REASONS)

function isStatusAllowed(status: string | undefined, type: string | undefined): boolean {
  if (!status) return true
  // JOB is the safe default when type is omitted on a partial update.
  const resolvedType = (type ?? 'JOB') as OpportunityType
  return isStatusAllowedForType(status as OpportunityStatus, resolvedType)
}

const platformEnum = z.enum(PLATFORMS)

export const createOpportunitySchema = z
  .object({
    title: z.string().min(1, 'Title is required'),
    description: z.string().min(1, 'Description is required'),
    type: opportunityTypeEnum.optional(),
    platform: platformEnum.optional().nullable(),
    status: opportunityStatusEnum.optional(),
    sourceUrl: z.string().url().optional().or(z.literal('')),
    postedAt: z.string().optional().or(z.literal('')),
    budget: z.number().min(0).optional().nullable(),
    budgetType: z.string().optional().or(z.literal('')),
    budgetRaw: z.string().optional().or(z.literal('')),
    duration: z.string().optional().or(z.literal('')),
    deliveryDays: z.number().int().min(0).optional().nullable(),
    category: z.string().optional().or(z.literal('')),
    subcategory: z.string().optional().or(z.literal('')),
    techStack: z.array(z.string()).optional(),
    responseCount: z.number().int().min(0).optional().nullable(),
    references: z.array(z.string()).optional(),
    additionalInfo: z.string().optional().or(z.literal('')),
    metadata: z.record(z.string(), z.unknown()).optional().nullable(),
    accountContactId: z.string().uuid().optional().nullable(),
    accountId: z.string().uuid().optional().nullable(),
    assignedToId: z.string().uuid().optional().nullable(),
    salesChannelId: z.string().uuid().optional().nullable(),
  })
  .refine((d) => isStatusAllowed(d.status, d.type), {
    message: 'Status is not allowed for this opportunity type',
    path: ['status'],
  })

export const updateOpportunitySchema = z.object({
  title: z.string().min(1).optional(),
  description: z.string().min(1).optional(),
  type: opportunityTypeEnum.optional(),
  platform: platformEnum.optional().nullable(),
  sourceUrl: z.string().url().optional().nullable(),
  postedAt: z.string().optional().nullable(),
  budget: z.number().min(0).optional().nullable(),
  budgetType: z.string().optional().nullable(),
  budgetRaw: z.string().optional().nullable(),
  duration: z.string().optional().nullable(),
  deliveryDays: z.number().int().min(0).optional().nullable(),
  category: z.string().optional().nullable(),
  subcategory: z.string().optional().nullable(),
  techStack: z.array(z.string()).optional(),
  responseCount: z.number().int().min(0).optional().nullable(),
  references: z.array(z.string()).optional(),
  additionalInfo: z.string().optional().nullable(),
  metadata: z.record(z.string(), z.unknown()).optional().nullable(),
  accountContactId: z.string().uuid().optional().nullable(),
  accountId: z.string().uuid().optional().nullable(),
  assignedToId: z.string().uuid().optional().nullable(),
  salesChannelId: z.string().uuid().optional().nullable(),
})

export const changeOpportunityStatusSchema = z
  .object({
    status: opportunityStatusEnum,
    lostReason: lostReasonEnum.nullable().optional(),
    lostNote: z.string().max(2000).nullable().optional(),
  })
  .refine((d) => !['LOST', 'SKIPPED'].includes(d.status) || !!d.lostReason, {
    message: 'Reason is required when status is LOST or SKIPPED',
    path: ['lostReason'],
  })

export const linkOpportunityContactSchema = z.object({
  accountContactId: z.string().uuid().nullable(),
})
