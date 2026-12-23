import { PLATFORMS } from '@agencyos/types'
import { z } from 'zod'

const isValidDate = (v: string) => !isNaN(Date.parse(v))

const salesChannelTypes = ['GIG', 'PROFILE', 'LANDING_PAGE', 'AD_CAMPAIGN', 'OTHER'] as const
const salesChannelStatuses = ['ACTIVE', 'PAUSED', 'ARCHIVED'] as const

export const createSalesChannelSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  type: z.enum(salesChannelTypes),
  platform: z.enum(PLATFORMS),
  url: z.string().url().optional().or(z.literal('')),
  status: z.enum(salesChannelStatuses).optional(),
  ownerId: z.string().uuid().optional().nullable(),
})

export const updateSalesChannelSchema = createSalesChannelSchema.partial()

export const listSalesChannelsQuerySchema = z.object({
  type: z.enum(salesChannelTypes).optional(),
  platform: z.enum(PLATFORMS).optional(),
  status: z.enum(salesChannelStatuses).optional(),
})

export const channelAnalyticsQuerySchema = z.object({
  startDate: z.string().refine(isValidDate, 'Invalid start date').optional(),
  endDate: z.string().refine(isValidDate, 'Invalid end date').optional(),
})

export const channelAnalyticsEntriesQuerySchema = channelAnalyticsQuerySchema.extend({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
})

export const createChannelAnalyticsSchema = z.object({
  channelId: z.string().uuid('Invalid channel ID'),
  date: z.string().min(1, 'Date is required'),
  impressions: z.number().int().min(0).optional().nullable(),
  clicks: z.number().int().min(0).optional().nullable(),
  conversions: z.number().int().min(0).optional().nullable(),
  spend: z.number().min(0).optional().nullable(),
  metadata: z.record(z.string(), z.unknown()).optional().nullable(),
})

export const updateChannelAnalyticsSchema = z
  .object({
    date: z.string().min(1, 'Date is required').refine(isValidDate, 'Invalid date').optional(),
    impressions: z.number().int().min(0).optional().nullable(),
    clicks: z.number().int().min(0).optional().nullable(),
    conversions: z.number().int().min(0).optional().nullable(),
    spend: z.number().min(0).optional().nullable(),
  })
  .refine((value) => Object.keys(value).length > 0, 'At least one field is required')
