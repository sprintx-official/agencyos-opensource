import { z } from 'zod'

const projectStatusEnum = z.enum([
  'PENDING',
  'IN_PROGRESS',
  'REVIEW',
  'COMPLETED',
  'ON_HOLD',
  'CANCELLED',
])

const projectMemberRoleEnum = z.enum(['LEAD_BUILDER', 'SUPPORTING_BUILDER', 'BD', 'OBSERVER'])

export const createProjectSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  accountId: z.string().uuid('Invalid account ID'),
  status: projectStatusEnum.optional(),
  description: z.string().optional().or(z.literal('')),
})

export const updateProjectSchema = z.object({
  name: z.string().min(1).optional(),
  accountId: z.string().uuid().optional(),
  status: projectStatusEnum.optional(),
  description: z.string().nullable().optional(),
})

export const addProjectMemberSchema = z.object({
  userId: z.string().uuid('Invalid user ID'),
  role: projectMemberRoleEnum,
})

export const updateProjectMemberSchema = z.object({
  role: projectMemberRoleEnum,
})

export const quickCreateProjectSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  accountId: z.string().uuid('Invalid account ID'),
})
