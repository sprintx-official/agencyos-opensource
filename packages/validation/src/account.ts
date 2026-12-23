import { LOST_REASONS, PLATFORMS } from '@agencyos/types'
import { z } from 'zod'

const platformEnum = z.enum(PLATFORMS)

const accountStatusEnum = z.enum([
  'PROSPECT',
  'INQUIRY',
  'CONTACTED',
  'ENGAGED',
  'ACTIVE',
  'INACTIVE',
  'CHURNED',
  'LOST',
])

const lostReasonEnum = z.enum(LOST_REASONS)

const leadDirectionEnum = z.enum(['INBOUND', 'OUTBOUND'])

const linkKindEnum = z.enum(['linkedin', 'website', 'twitter', 'portfolio', 'email', 'other'])

export const linkSchema = z.object({
  kind: linkKindEnum,
  url: z.string().min(1).max(500),
})

export const createAccountSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  email: z.string().email('Invalid email').optional().or(z.literal('')),
  phone: z.string().optional().or(z.literal('')),
  status: accountStatusEnum.optional(),
  platforms: z.array(platformEnum).optional(),
  notes: z.string().optional().or(z.literal('')),
  country: z.string().optional().or(z.literal('')),
  tagIds: z.array(z.string().uuid()).optional(),
  primaryOwnerId: z.string().uuid().optional().or(z.literal('')),
  source: z.string().optional().or(z.literal('')),
  lastContactDate: z.string().optional().nullable(),
  contactedAt: z.string().optional().nullable(),
  salesChannelId: z.string().uuid().optional().nullable(),
  estimatedValue: z.number().nonnegative().optional().nullable(),
  direction: leadDirectionEnum.nullable().optional(),
  nextStep: z.string().max(300).nullable().optional(),
  nextStepDueAt: z.string().datetime().nullable().optional(),
  links: z.array(linkSchema).nullable().optional(),
  lostReason: lostReasonEnum.nullable().optional(),
  lostNote: z.string().max(1000).nullable().optional(),
})

export const updateAccountSchema = z.object({
  name: z.string().min(1).optional(),
  email: z.string().email('Invalid email').optional().or(z.literal('')).or(z.null()),
  phone: z.string().nullable().optional(),
  status: accountStatusEnum.optional(),
  platforms: z.array(platformEnum).optional(),
  notes: z.string().nullable().optional(),
  country: z.string().nullable().optional(),
  tagIds: z.array(z.string().uuid()).optional(),
  primaryOwnerId: z.string().uuid().nullable().optional(),
  source: z.string().optional().or(z.literal('')),
  lastContactDate: z.string().optional().nullable(),
  contactedAt: z.string().optional().nullable(),
  salesChannelId: z.string().uuid().optional().nullable(),
  estimatedValue: z.number().nonnegative().optional().nullable(),
  direction: leadDirectionEnum.nullable().optional(),
  nextStep: z.string().max(300).nullable().optional(),
  nextStepDueAt: z.string().datetime().nullable().optional(),
  links: z.array(linkSchema).nullable().optional(),
  lostReason: lostReasonEnum.nullable().optional(),
  lostNote: z.string().max(1000).nullable().optional(),
  excludedFromStats: z.boolean().optional(),
})

export const createAccountContactSchema = z.object({
  name: z.string().min(1, 'Contact name is required'),
  email: z.string().email('Invalid email').optional().or(z.literal('')),
  phone: z.string().optional().or(z.literal('')),
  role: z.string().optional().or(z.literal('')),
  isPrimary: z.boolean().optional(),
  platformIdentifiers: z.record(z.string(), z.string()).optional(),
})

export const updateAccountContactSchema = z.object({
  name: z.string().min(1).optional(),
  email: z.string().email('Invalid email').nullable().optional(),
  phone: z.string().nullable().optional(),
  role: z.string().nullable().optional(),
  isPrimary: z.boolean().optional(),
  platformIdentifiers: z.record(z.string(), z.string()).optional(),
})

export const assignAccountSchema = z.object({
  userId: z.string().uuid('Invalid user ID'),
})

export const quickCreateAccountSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  country: z.string().optional().or(z.literal('')),
  email: z.string().email('Invalid email').optional().or(z.literal('')),
  platform: platformEnum.optional(),
  source: z.string().optional().or(z.literal('')),
  contactName: z.string().optional().or(z.literal('')),
})

export const createTouchSchema = z.object({
  kind: z.enum(['EMAIL', 'CALL', 'LINKEDIN_MSG', 'MEETING', 'NOTE']),
  note: z.string().max(2000).optional().nullable(),
  at: z.string().datetime().optional().nullable(),
})

export const updateNextStepSchema = z.object({
  text: z.string().max(300).nullable(),
  dueAt: z.string().datetime().nullable().optional(),
})

export const bulkStatusSchema = z.object({
  ids: z.array(z.string().uuid()).min(1).max(100),
  status: accountStatusEnum,
})

export const bulkAssignSchema = z.object({
  ids: z.array(z.string().uuid()).min(1).max(100),
  userId: z.string().uuid(),
})

export const bulkTagSchema = z.object({
  ids: z.array(z.string().uuid()).min(1).max(100),
  tagId: z.string().uuid(),
})

export const bulkDeleteSchema = z.object({
  ids: z.array(z.string().uuid()).min(1).max(100),
})

export const createTagSchema = z.object({
  name: z.string().trim().min(1).max(50),
  color: z.string().trim().min(1).max(20).optional(),
})
